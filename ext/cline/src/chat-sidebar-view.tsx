import type { ViewPaneProps } from '@4d/ide-extension-api'
import { useEffect, useMemo, useState } from 'react'
import { buildChatHistory } from './chat/build-chat-history'
import { hasBlockingValidationIssues } from './chat/chat-approval-card'
import { formatChoiceReply } from './chat/chat-choice-parse'
import { compactTranscriptItems } from './chat/chat-compact'
import { ChatComposer } from './chat/chat-composer'
import { blobToDataUrl, isVirtualAttachmentPath } from './chat/chat-composer-attachments'
import {
  type ContributedSkill,
  type LocalSlashCommand,
  listContributedSkillsFromPacks,
  prepareOutgoingPrompt,
  skillNameSet,
} from './chat/chat-composer-commands'
import { ChatDropZone } from './chat/chat-drop-zone'
import { ChatHeader } from './chat/chat-header'
import { ChatImagePreviewDialog } from './chat/chat-image-preview-dialog'
import {
  isProjectImagePath,
  loadProjectImagePreviewUrl,
  openProjectFileInEditor,
} from './chat/chat-open-file'
import { openContributedSkill } from './chat/chat-open-skill'
import { collectEditsAfterMessage, revertEditsFromTools } from './chat/chat-revert-edits'
import { chatSessionStore } from './chat/chat-session-store'
import { applySidecarMessage } from './chat/chat-sidecar-events'
import { ChatTranscript } from './chat/chat-transcript'
import {
  type ComposerAttachment,
  extractMentionPaths,
  flattenProjectFiles,
  openClineSettings,
} from './chat/chat-types'
import { useChatSessionStore } from './chat/use-chat-session-store'
import type { AgentMode } from './protocol'
import { getClineRuntime, readClineConfig } from './runtime-state'
import { useClineT } from './use-cline-t'

const MODES: AgentMode[] = ['act', 'plan', 'yolo', 'zen']
const MAX_FILE_CHARS = 24_000

export function ClineSidebarView(_props: ViewPaneProps) {
  const t = useClineT()
  const runtime = getClineRuntime()
  const snapshot = useChatSessionStore()
  const active = snapshot.sessions.find((session) => session.id === snapshot.activeId)
  const mode = active?.mode ?? 'act'
  const items = active?.items ?? []
  const [files, setFiles] = useState<Array<{ path: string; name: string }>>([])
  const [skills, setSkills] = useState<ContributedSkill[]>([])
  const [resendError, setResendError] = useState<string | null>(null)
  const [imagePreview, setImagePreview] = useState<{ path: string; url: string } | null>(null)

  useEffect(() => {
    const rootPath = runtime?.ctx.workspace.getProject()?.rootPath ?? null
    chatSessionStore.ensureProject(rootPath)
    if (!chatSessionStore.getSnapshot().status) {
      chatSessionStore.setStatus(t('ui.ready'))
    }
  }, [runtime, t])

  useEffect(() => {
    if (!runtime) {
      setSkills([])
      return
    }
    setSkills(listContributedSkillsFromPacks(runtime.ctx.ai.listPacks()))
  }, [runtime])

  useEffect(() => {
    if (!runtime) {
      chatSessionStore.setError(t('ui.desktopOnly'))
      return
    }
    try {
      setFiles(flattenProjectFiles(runtime.ctx.project.getTree()))
    } catch {
      setFiles([])
    }

    return runtime.client.subscribe((message) => {
      if (message.type === 'titleResult') {
        if (message.title && message.requestId.startsWith('title-')) {
          const sessionId = message.requestId.slice('title-'.length)
          chatSessionStore.setSessionTitle(sessionId, message.title)
        }
        return
      }
      applySidecarMessage(message, {
        ready: t('ui.ready'),
        callingModel: t('ui.callingModel'),
        callingModelStep: (step) => t('ui.callingModelStep').replace('{step}', String(step)),
        reasoning: t('ui.reasoning'),
        thinking: t('ui.thinking'),
      })
      if (message.type === 'runCommandMirror') {
        void runtime.mirrorCommand(message.command)
      }
      if (message.type === 'hostTool') {
        void runtime.handleHostTool(message)
      }
    })
  }, [runtime, t])

  const modeOptions = useMemo(
    () =>
      MODES.map((value) => ({
        value,
        label: t(`ui.mode.${value}`),
        description: t(`ui.mode.${value}.description`),
      })),
    [t]
  )

  const skillNames = useMemo(() => skillNameSet(skills), [skills])

  const handleOpenSkill = (skillName: string) => {
    if (!runtime) return
    void openContributedSkill(runtime.ctx, runtime.ctx.ai.listPacks(), skillName)
  }

  const handleOpenFile = (path: string) => {
    if (!runtime) return
    void (async () => {
      const fromComposer = chatSessionStore
        .getComposerAttachments()
        .find((item) => item.path === path)
      // Prefer newest transcript attachment that still has image bytes.
      let transcriptAttachment: ComposerAttachment | undefined
      const sessionItems = chatSessionStore.getActiveSession().items
      for (let index = sessionItems.length - 1; index >= 0; index--) {
        const item = sessionItems[index]
        if (item?.kind !== 'user') continue
        const match = item.attachments?.find((entry) => entry.path === path)
        if (!match) continue
        if (match.content?.startsWith('data:image/')) {
          transcriptAttachment = match
          break
        }
        transcriptAttachment ??= match
      }
      const imageAttachment = [fromComposer, transcriptAttachment].find((item) =>
        item?.content?.startsWith('data:image/')
      )
      if (imageAttachment?.content?.startsWith('data:image/')) {
        setImagePreview({ path, url: imageAttachment.content })
        return
      }
      if (isVirtualAttachmentPath(path)) {
        return
      }
      if (isProjectImagePath(path)) {
        const url = await loadProjectImagePreviewUrl(runtime.ctx, path)
        if (url) {
          setImagePreview((prev) => {
            if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url)
            return { path, url }
          })
        }
        return
      }
      await openProjectFileInEditor(runtime.ctx, path)
    })()
  }

  const handleOpenAttachment = (attachment: ComposerAttachment) => {
    if (attachment.content?.startsWith('data:image/')) {
      setImagePreview({ path: attachment.path, url: attachment.content })
      return
    }
    handleOpenFile(attachment.path)
  }

  const loadAttachment = async (path: string): Promise<ComposerAttachment> => {
    if (!runtime) return { path }
    if (isVirtualAttachmentPath(path)) {
      const existing = chatSessionStore.getComposerAttachments().find((item) => item.path === path)
      return existing ?? { path, virtual: true }
    }
    const absolute = runtime.ctx.project.resolveRelativePath(path) ?? path
    try {
      if (!(await runtime.ctx.fs.exists(absolute))) return { path }
      if (isProjectImagePath(path)) {
        const url = await runtime.ctx.env.getFileUrl(absolute)
        if (url) {
          const response = await fetch(url)
          const blob = await response.blob()
          const content = await blobToDataUrl(blob)
          return { path, content, mimeType: blob.type || undefined }
        }
      }
      const content = await runtime.ctx.fs.readTextFile(absolute)
      return { path, content: content.slice(0, MAX_FILE_CHARS) }
    } catch {
      return { path }
    }
  }

  const abortSessionTurn = (sessionId: string) => {
    try {
      runtime?.client.send({ type: 'abort', sessionId })
    } catch {
      /* ignore */
    }
    chatSessionStore.setPendingChoice(null, sessionId)
    chatSessionStore.setPendingApproval(null, sessionId)
    chatSessionStore.clearSoftChoice(sessionId)
    chatSessionStore.setBusy(false, sessionId)
    chatSessionStore.setStatus(t('ui.ready'), sessionId)
    chatSessionStore.setThinkingText('', sessionId)
    chatSessionStore.setDraftText('', sessionId)
    chatSessionStore.setItems(
      (prev) => prev.filter((item) => item.id !== 'thinking' && item.id !== 'streaming'),
      sessionId
    )
  }

  const send = async (prompt: string, attachments: ComposerAttachment[]) => {
    if (!runtime) return
    const sessionId = snapshot.activeId
    if (chatSessionStore.isSessionBusy(sessionId)) return
    const activeItems = chatSessionStore.getActiveSession().items
    const isFirstUserMessage = !activeItems.some((item) => item.kind === 'user')
    const outgoing = prepareOutgoingPrompt(prompt, skills)
    const sidecarPrompt = outgoing.prompt
    const displayPrompt = outgoing.expanded ? prompt : sidecarPrompt
    // Capture prior turns before we append the new user message.
    const history = buildChatHistory(activeItems)
    chatSessionStore.setError(null, sessionId)
    chatSessionStore.setBusy(true, sessionId)
    chatSessionStore.setStatus(t('ui.starting'), sessionId)
    chatSessionStore.setDraftText('', sessionId)
    chatSessionStore.setThinkingText('', sessionId)
    chatSessionStore.finishEditResend()
    setResendError(null)

    try {
      const project = runtime.ctx.workspace.getProject()
      if (!project) throw new Error('Open a project first')

      const mentionPaths = extractMentionPaths(displayPrompt, files)
      const merged = new Map<string, ComposerAttachment>()
      for (const item of attachments) {
        if (item.content != null || item.virtual) {
          merged.set(item.path, item)
          continue
        }
        merged.set(item.path, await loadAttachment(item.path))
      }
      for (const path of mentionPaths) {
        if (!merged.has(path)) {
          merged.set(path, await loadAttachment(path))
        }
      }
      const resolvedAttachments = [...merged.values()]

      // Immediate feedback — do not wait for the first sidecar token.
      chatSessionStore.setItems(
        (prev) => [
          ...prev.filter((item) => item.id !== 'thinking' && item.id !== 'streaming'),
          {
            id: `u-${Date.now()}`,
            kind: 'user',
            text: displayPrompt,
            attachments: resolvedAttachments.length > 0 ? resolvedAttachments : undefined,
          },
          { id: 'thinking', kind: 'thinking', text: '', streaming: true },
        ],
        sessionId
      )

      await runtime.client.ensureStarted({
        workspaceRoot: project.rootPath,
        ...readClineConfig(),
        mode,
      })
      chatSessionStore.setStatus(t('ui.working'), sessionId)
      runtime.client.send({
        type: 'chat',
        sessionId,
        prompt: sidecarPrompt,
        mode,
        attachments: resolvedAttachments,
        history: history.length > 0 ? history : undefined,
        mentionedPaths: mentionPaths.length > 0 ? mentionPaths : undefined,
      })
      if (isFirstUserMessage && sessionId) {
        runtime.client.send({
          type: 'generateTitle',
          requestId: `title-${sessionId}`,
          prompt: displayPrompt,
        })
      }
    } catch (err) {
      chatSessionStore.setBusy(false, sessionId)
      chatSessionStore.setStatus(t('ui.ready'), sessionId)
      chatSessionStore.setThinkingText('', sessionId)
      chatSessionStore.setItems(
        (prev) => prev.filter((item) => !(item.id === 'thinking' && item.kind === 'thinking')),
        sessionId
      )
      chatSessionStore.setError(err instanceof Error ? err.message : String(err), sessionId)
    }
  }

  const createSession = () => {
    chatSessionStore.createSession(mode)
  }

  const handleLocalCommand = (command: LocalSlashCommand, args?: string) => {
    const sessionId = snapshot.activeId
    if (command === 'new') {
      createSession()
      return
    }
    if (command === 'clear') {
      if (chatSessionStore.isSessionBusy(sessionId)) {
        abortSessionTurn(sessionId)
      }
      try {
        runtime?.client.send({ type: 'disposeSession', sessionId })
      } catch {
        /* ignore */
      }
      chatSessionStore.setItems(() => [], sessionId)
      chatSessionStore.resetSessionTurn(sessionId)
      chatSessionStore.setUsage(null, sessionId)
      chatSessionStore.clearComposer()
      chatSessionStore.cancelEditUserMessage()
      chatSessionStore.setError(null, sessionId)
      chatSessionStore.setStatus(t('ui.ready'), sessionId)
      setResendError(null)
      return
    }
    if (command === 'compact') {
      if (chatSessionStore.isSessionBusy(sessionId)) {
        abortSessionTurn(sessionId)
      }
      const current = chatSessionStore.getActiveSession().items
      const result = compactTranscriptItems(current)
      if (!result.compacted) {
        chatSessionStore.setStatus(t('ui.compactNothing'), sessionId)
        return
      }
      try {
        runtime?.client.send({ type: 'disposeSession', sessionId })
      } catch {
        /* ignore */
      }
      chatSessionStore.setItems(() => result.items, sessionId)
      chatSessionStore.resetSessionTurn(sessionId)
      chatSessionStore.clearComposer()
      chatSessionStore.cancelEditUserMessage()
      chatSessionStore.setError(null, sessionId)
      chatSessionStore.setStatus(t('ui.compacted'), sessionId)
      setResendError(null)
      return
    }
    if (command === 'settings') {
      openClineSettings()
      return
    }
    if (command === 'mode' && args) {
      chatSessionStore.setMode(args as AgentMode)
    }
  }

  const handleResend = async (revert: boolean) => {
    const editingId = snapshot.editingMessageId
    const sessionId = snapshot.activeId
    if (!editingId || !runtime || chatSessionStore.isSessionBusy(sessionId)) return
    const prompt = chatSessionStore.getComposerInput().trim()
    const attachments = chatSessionStore.getComposerAttachments()
    if (!prompt && attachments.length === 0) return

    abortSessionTurn(sessionId)
    chatSessionStore.setError(null, sessionId)

    const removed = chatSessionStore.truncateFromMessage(editingId)
    setResendError(null)

    if (revert) {
      const edits = collectEditsAfterMessage(removed)
      const { errors } = await revertEditsFromTools(runtime.ctx, edits)
      if (errors.length > 0) {
        setResendError(t('ui.resendRevertError', { paths: errors.join(', ') }))
      }
    }

    await send(prompt, attachments)
    chatSessionStore.clearComposer()
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ChatHeader
        status={snapshot.status || t('ui.ready')}
        usage={snapshot.usage}
        showCost={readClineConfig().showCost}
        usageLabel={t('ui.usage')}
        sessions={snapshot.sessions}
        activeSessionId={snapshot.activeId}
        sessionPhases={snapshot.sessionPhases}
        sessionLabels={{
          sessions: t('ui.sessions'),
          newSession: t('ui.newSession'),
          deleteSession: t('ui.deleteSession'),
          empty: t('ui.sessionsEmpty'),
          search: t('ui.sessionsSearch'),
          favorites: t('ui.sessionsFavorites'),
          recent: t('ui.sessionsRecent'),
          favorite: t('ui.sessionFavorite'),
          unfavorite: t('ui.sessionUnfavorite'),
          noMatches: t('ui.sessionsNoMatches'),
          statusRunning: t('ui.sessionStatusRunning'),
          statusAnswered: t('ui.sessionStatusAnswered'),
          statusError: t('ui.sessionStatusError'),
          statusApproval: t('ui.sessionStatusApproval'),
        }}
        onSelectSession={(id) => {
          chatSessionStore.selectSession(id)
        }}
        onCreateSession={createSession}
        onDeleteSession={(id) => {
          if (chatSessionStore.isSessionBusy(id)) {
            abortSessionTurn(id)
          }
          try {
            runtime?.client.send({ type: 'disposeSession', sessionId: id })
          } catch {
            /* ignore */
          }
          chatSessionStore.deleteSession(id)
        }}
        onToggleFavorite={(id) => chatSessionStore.toggleFavorite(id)}
      />
      <ChatDropZone
        projectRoot={runtime?.ctx.workspace.getProject()?.rootPath ?? null}
        files={files}
        mentionHint={t('ui.dropToMention')}
        attachHint={t('ui.dropToAttach')}
        attachErrorLabel={t('ui.attachOutsideProject')}
      >
        <ChatTranscript
          items={items}
          sessionId={snapshot.activeId}
          busy={snapshot.busy}
          statusText={snapshot.status}
          emptyLabel={t('ui.empty')}
          thinkingLabel={t('ui.thinking')}
          workingLabel={t('ui.working')}
          modelWaitPatienceLabel={t('ui.modelWaitPatience')}
          modelWaitLongLabel={t('ui.modelWaitLong')}
          toolInputLabel={t('ui.toolInput')}
          toolOutputLabel={t('ui.toolOutput')}
          openFileLabel={t('ui.openFile')}
          previewAttachmentLabel={t('ui.previewAttachment')}
          reviewLabel={t('ui.reviewDiff')}
          runningLabel={t('ui.commandRunning')}
          readingLabel={t('ui.readingFiles')}
          filesReadLabel={t('ui.filesRead')}
          usingSkillLabel={t('ui.usingSkill')}
          skillRequestLabel={t('ui.skillRequest')}
          answerLabel={t('ui.choiceAnswer')}
          validateOkLabel={t('ui.validateOk')}
          validateIssuesLabel={t('ui.validateIssues')}
          validateDisconnectedLabel={t('ui.validateDisconnected')}
          validateFailedLabel={t('ui.validateFailed')}
          validateRunningLabel={t('ui.validateRunning')}
          totalDurationLabel={t('ui.totalDuration')}
          scrollToBottomLabel={t('ui.scrollToBottom')}
          pendingApproval={snapshot.pendingApproval}
          pendingChoice={snapshot.pendingChoice}
          softChoice={snapshot.softChoice}
          approveLabel={t('ui.approve')}
          rejectLabel={t('ui.reject')}
          pendingEditsLabel={t('ui.pendingEdits')}
          validationErrorsLabel={t('ui.validationErrors')}
          choiceLabels={{
            submit: t('ui.choiceSubmit'),
            dismiss: t('ui.choiceDismiss'),
            selectHint: t('ui.choiceSelectHint'),
            selectHintMulti: t('ui.choiceSelectHintMulti'),
            confirmHint: t('ui.choiceConfirmHint'),
          }}
          error={snapshot.error}
          skillNames={skillNames}
          onApprove={() => {
            const pending = chatSessionStore.getSnapshot().pendingApproval
            if (!pending || hasBlockingValidationIssues(pending.validation)) return
            runtime?.client.send({
              type: 'approval',
              requestId: pending.requestId,
              approved: true,
              acceptedPaths: pending.files?.map((file) => file.path),
            })
            void runtime?.openReviewFiles(pending.files ?? [])
            chatSessionStore.setPendingApproval(null)
          }}
          onReject={() => {
            const pending = chatSessionStore.getSnapshot().pendingApproval
            if (!pending) return
            runtime?.client.send({
              type: 'approval',
              requestId: pending.requestId,
              approved: false,
            })
            chatSessionStore.setPendingApproval(null)
          }}
          onSubmitChoice={({ selected, mode, source, requestId }) => {
            const reply = formatChoiceReply(selected, mode)
            if (!reply) return
            if (source === 'tool' && requestId) {
              runtime?.client.send({ type: 'choice', requestId, selected })
              chatSessionStore.setPendingChoice(null)
              chatSessionStore.setBusy(true)
              chatSessionStore.setStatus(t('ui.working'))
              return
            }
            chatSessionStore.clearSoftChoice()
            void send(reply, [])
          }}
          onDismissSoftChoice={() => chatSessionStore.clearSoftChoice()}
          editLabel={t('ui.editMessage')}
          copyLabel={t('ui.copyMessage')}
          copiedLabel={t('ui.copiedMessage')}
          onEditUserMessage={(messageId) => {
            setResendError(null)
            chatSessionStore.beginEditUserMessage(messageId)
          }}
          onOpenSkill={handleOpenSkill}
          onOpenFile={handleOpenFile}
          onOpenAttachment={handleOpenAttachment}
          files={files}
        />
        <ChatComposer
          files={files}
          busy={snapshot.busy}
          mode={mode}
          modes={modeOptions}
          modeLabel={t('ui.mode')}
          focusNonce={snapshot.composerFocusNonce}
          skills={skills}
          editingMessageId={snapshot.editingMessageId}
          resendError={resendError}
          labels={{
            placeholder: t('ui.placeholder'),
            send: t('ui.send'),
            stop: t('ui.stop'),
            model: t('ui.model'),
            modelSearch: t('ui.modelSearch'),
            modelAuto: t('ui.modelAuto'),
            modelAutoDescription: t('ui.modelAutoDescription'),
            settings: t('ui.openSettings'),
            attach: t('ui.attach'),
            attachSearch: t('ui.attachSearch'),
            mentionEmpty: t('ui.mentionEmpty'),
            commandEmpty: t('ui.commandEmpty'),
            commandsSection: t('ui.commandsSection'),
            skillsSection: t('ui.skillsSection'),
            removeAttachment: t('ui.removeAttachment'),
            resend: t('ui.resend'),
            resendWithRevert: t('ui.resendWithRevert'),
            cancelEdit: t('ui.cancelEdit'),
            editingMessage: t('ui.editingMessage'),
            openSkillHint: t('ui.openSkillHint'),
            openFileHint: t('ui.previewAttachment'),
            attachError: t('ui.attachOutsideProject'),
          }}
          onModeChange={(next) => chatSessionStore.setMode(next)}
          onLocalCommand={handleLocalCommand}
          onOpenSkill={handleOpenSkill}
          onOpenFile={handleOpenFile}
          onResend={(revert) => void handleResend(revert)}
          onCancelEdit={() => {
            setResendError(null)
            chatSessionStore.cancelEditUserMessage()
          }}
          onSend={(prompt, attachments) => void send(prompt, attachments)}
          onStop={() => abortSessionTurn(snapshot.activeId)}
          onLoadAttachment={loadAttachment}
        />
      </ChatDropZone>
      <ChatImagePreviewDialog
        open={imagePreview !== null}
        path={imagePreview?.path ?? null}
        url={imagePreview?.url ?? null}
        onOpenChange={(open) => {
          if (open) return
          setImagePreview((prev) => {
            if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url)
            return null
          })
        }}
      />
    </div>
  )
}
