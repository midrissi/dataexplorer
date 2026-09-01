import { endEditorDrag, peekEditorDrag } from '@4d/ide-host'
import {
  Button,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { Paperclip, SendHorizontal, Settings, Square, X } from 'lucide-react'
import type { ClipboardEvent as ReactClipboardEvent, DragEvent as ReactDragEvent } from 'react'
import { useCallback, useMemo, useState } from 'react'
import type { AgentMode } from '../protocol'
import { ChatCommandMenu } from './chat-command-menu'
import {
  absoluteToProjectRelative,
  attachmentDisplayName,
  attachmentFromFile,
  collectDropAttachmentTargets,
  collectPasteFiles,
  hasAttachableDrop,
  isImageAttachment,
} from './chat-composer-attachments'
import type { ContributedSkill, LocalSlashCommand } from './chat-composer-commands'
import { ChatComposerInput } from './chat-composer-input'
import { ChatMentionMenu } from './chat-mention-menu'
import { ChatModeSelect, type ModeOption } from './chat-mode-select'
import { ChatModelSelect } from './chat-model-select'
import { ChatResendBar } from './chat-resend-bar'
import type { ComposerAttachment } from './chat-types'
import { openClineSettings } from './chat-types'
import { useChatComposer } from './use-chat-composer'

export function ChatComposer({
  files,
  busy,
  mode,
  modes,
  modeLabel,
  labels,
  focusNonce,
  skills,
  editingMessageId,
  resendError,
  onModeChange,
  onSend,
  onStop,
  onLoadAttachment,
  onLocalCommand,
  onResend,
  onCancelEdit,
  onOpenSkill,
  onOpenFile,
  projectRoot,
}: {
  files: Array<{ path: string; name: string }>
  busy: boolean
  mode: AgentMode
  modes: ModeOption[]
  modeLabel: string
  skills: ContributedSkill[]
  editingMessageId?: string | null
  resendError?: string | null
  projectRoot?: string | null
  labels: {
    placeholder: string
    send: string
    stop: string
    model: string
    modelSearch: string
    modelAuto: string
    modelAutoDescription: string
    settings: string
    attach: string
    attachSearch: string
    mentionEmpty: string
    commandEmpty: string
    commandsSection: string
    skillsSection: string
    removeAttachment: string
    resend: string
    resendWithRevert: string
    cancelEdit: string
    editingMessage: string
    openSkillHint: string
    openFileHint: string
    dropHint: string
    attachError: string
  }
  focusNonce?: number
  onModeChange: (mode: AgentMode) => void
  onSend: (prompt: string, attachments: ComposerAttachment[]) => void
  onStop: () => void
  onLoadAttachment: (path: string) => Promise<ComposerAttachment>
  onLocalCommand: (command: LocalSlashCommand, args?: string) => void
  onResend: (revert: boolean) => void
  onCancelEdit: () => void
  onOpenSkill?: (skillName: string) => void
  onOpenFile?: (path: string) => void
}) {
  const composer = useChatComposer({ files, focusNonce, skills, onSend, onLocalCommand })
  const { addAttachment } = composer
  const [attachOpen, setAttachOpen] = useState(false)
  const [attachQuery, setAttachQuery] = useState('')
  const [dropActive, setDropActive] = useState(false)
  const [attachError, setAttachError] = useState<string | null>(null)

  const attachFiles = useCallback(
    async (fileList: File[]) => {
      if (fileList.length === 0) return
      setAttachError(null)
      for (const file of fileList) {
        try {
          const attachment = await attachmentFromFile(file)
          composer.addAttachment(attachment)
        } catch (error) {
          setAttachError(error instanceof Error ? error.message : String(error))
          break
        }
      }
    },
    [composer.addAttachment]
  )

  const attachProjectPath = useCallback(
    async (absolutePath: string) => {
      setAttachError(null)
      if (!projectRoot) {
        setAttachError(labels.attachError)
        return
      }
      const relative = absoluteToProjectRelative(projectRoot, absolutePath)
      if (!relative) {
        setAttachError(labels.attachError)
        return
      }
      try {
        const attachment = await onLoadAttachment(relative)
        addAttachment(attachment)
      } catch (error) {
        setAttachError(error instanceof Error ? error.message : String(error))
      }
    },
    [addAttachment, labels.attachError, onLoadAttachment, projectRoot]
  )

  const handlePaste = useCallback(
    (event: ReactClipboardEvent<HTMLTextAreaElement>) => {
      const pastedFiles = collectPasteFiles(event.clipboardData)
      if (pastedFiles.length === 0) return
      event.preventDefault()
      void attachFiles(pastedFiles)
    },
    [attachFiles]
  )

  const handleDragOver = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasAttachableDrop(event.dataTransfer) && !peekEditorDrag()) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDropActive(true)
  }, [])

  const handleDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      setDropActive(false)
      const targets = collectDropAttachmentTargets(event.dataTransfer, {
        fallbackIdeDrag: peekEditorDrag(),
      })
      if (targets.length === 0) return
      event.preventDefault()
      endEditorDrag()
      void (async () => {
        for (const target of targets) {
          if (target.kind === 'file') {
            await attachFiles([target.file])
          } else {
            await attachProjectPath(target.path)
          }
        }
      })()
    },
    [attachFiles, attachProjectPath]
  )

  const attachSuggestions = useMemo(() => {
    const q = attachQuery.trim().toLowerCase()
    const list = q
      ? files.filter(
          (file) => file.path.toLowerCase().includes(q) || file.name.toLowerCase().includes(q)
        )
      : files
    return list.slice(0, 40)
  }, [attachQuery, files])

  return (
    <TooltipProvider delayDuration={200}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: composer drop target for file attachments */}
      <div
        className={cn(
          'relative shrink-0 space-y-1.5 border-border border-t p-2 transition-colors',
          dropActive && 'bg-primary/5 ring-2 ring-primary/30 ring-inset'
        )}
        onDragEnter={() => setDropActive(true)}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
          setDropActive(false)
        }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {dropActive ? (
          <p className="pointer-events-none absolute inset-x-2 top-1 z-20 text-[10px] text-primary">
            {labels.dropHint}
          </p>
        ) : null}
        {editingMessageId ? (
          <ChatResendBar
            label={labels.editingMessage}
            resendLabel={labels.resend}
            resendWithRevertLabel={labels.resendWithRevert}
            cancelLabel={labels.cancelEdit}
            error={resendError}
            busy={busy}
            onResend={onResend}
            onCancel={onCancelEdit}
          />
        ) : null}

        {composer.slashOpen ? (
          <ChatCommandMenu
            commands={composer.slashSuggestions}
            selectedIndex={composer.slashIndex}
            commandsLabel={labels.commandsSection}
            skillsLabel={labels.skillsSection}
            emptyLabel={labels.commandEmpty}
            onSelect={composer.insertSlashCommand}
          />
        ) : composer.mentionOpen ? (
          <ChatMentionMenu
            items={composer.mentionSuggestions}
            selectedIndex={composer.mentionIndex}
            emptyLabel={labels.mentionEmpty}
            onSelect={composer.insertMention}
          />
        ) : null}

        {composer.attachments.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {composer.attachments.map((item) => (
              <span
                key={item.path}
                className="inline-flex max-w-full items-center gap-0.5 rounded-sm border border-primary/25 bg-primary/10 py-0.5 pr-0.5 pl-1.5 text-[10px]"
                title={item.path}
              >
                <button
                  type="button"
                  className="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 text-left hover:underline"
                  aria-label={labels.openFileHint}
                  onClick={() => onOpenFile?.(item.path)}
                >
                  {isImageAttachment(item) && item.content?.startsWith('data:image/') ? (
                    <img
                      src={item.content}
                      alt=""
                      className="size-4 shrink-0 rounded-sm object-cover"
                    />
                  ) : null}
                  <span className="min-w-0 truncate">{attachmentDisplayName(item.path)}</span>
                </button>
                <button
                  type="button"
                  className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                  aria-label={labels.removeAttachment}
                  onClick={() => composer.removeAttachment(item.path)}
                >
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        {attachError ? (
          <p className="text-[10px] text-destructive" role="alert">
            {attachError}
          </p>
        ) : null}

        <ChatComposerInput
          value={composer.input}
          placeholder={labels.placeholder}
          focusNonce={focusNonce}
          skills={skills}
          files={files}
          openSkillHint={labels.openSkillHint}
          openFileHint={labels.openFileHint}
          onChange={composer.handleInputChange}
          onSelect={composer.setCaret}
          onOpenSkill={onOpenSkill}
          onOpenFile={onOpenFile}
          onKeyDown={(event) => {
            composer.handleKeyDown(event)
          }}
          onPaste={handlePaste}
        />

        <div className="flex flex-wrap items-center gap-1">
          <ChatModeSelect
            mode={mode}
            modes={modes}
            modeLabel={modeLabel}
            onModeChange={onModeChange}
          />

          <ChatModelSelect
            label={labels.model}
            searchPlaceholder={labels.modelSearch}
            autoLabel={labels.modelAuto}
            autoDescription={labels.modelAutoDescription}
          />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 shrink-0 text-muted-foreground"
                aria-label={labels.settings}
                onClick={() => openClineSettings()}
              >
                <Settings className="size-3.5" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{labels.settings}</TooltipContent>
          </Tooltip>

          <Popover open={attachOpen} onOpenChange={setAttachOpen}>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7 shrink-0 text-muted-foreground"
                    aria-label={labels.attach}
                  >
                    <Paperclip className="size-3.5" aria-hidden />
                  </Button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>{labels.attach}</TooltipContent>
            </Tooltip>
            <PopoverContent align="start" className="w-72 p-1.5">
              <input
                value={attachQuery}
                onChange={(event) => setAttachQuery(event.target.value)}
                placeholder={labels.attachSearch}
                className="mb-1 h-7 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <ul className="max-h-48 overflow-auto">
                {attachSuggestions.map((file) => (
                  <li key={file.path}>
                    <button
                      type="button"
                      className={cn(
                        'flex w-full flex-col rounded-sm px-2 py-1.5 text-left text-[11px] hover:bg-muted'
                      )}
                      onClick={() => {
                        void onLoadAttachment(file.path).then((attachment) => {
                          composer.addAttachment(attachment)
                          setAttachOpen(false)
                          setAttachQuery('')
                        })
                      }}
                    >
                      <span className="font-medium">{file.name}</span>
                      <span className="truncate text-[10px] text-muted-foreground">
                        {file.path}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>

          <div className="ml-auto flex gap-1">
            {busy ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-[11px]"
                onClick={onStop}
              >
                <Square className="size-3" aria-hidden />
                {labels.stop}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                className="h-7 gap-1 text-[11px]"
                disabled={!composer.input.trim() && composer.attachments.length === 0}
                onClick={() => composer.submit()}
              >
                <SendHorizontal className="size-3.5" aria-hidden />
                {labels.send}
              </Button>
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}
