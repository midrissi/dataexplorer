import { ScrollArea } from '@4d/ui'
import type { RefObject } from 'react'
import type { SidecarServerMessage } from '../protocol'
import { ChatApprovalCard } from './chat-approval-card'
import { ChatChoiceCard } from './chat-choice-card'
import type { ParsedChoiceMode } from './chat-choice-parse'
import { ChatMessageRow } from './chat-message-row'
import type { PendingChoice, SoftChoicePrompt } from './chat-session-turn'
import { ChatThinkingRow } from './chat-thinking-row'
import { ChatToolRow } from './chat-tool-row'
import type { ChatTranscriptItem, ComposerAttachment } from './chat-types'
import { formatDurationMs } from './format-duration'

function turnWallDurationMs(items: ChatTranscriptItem[]): number | null {
  let turnStart: number | null = null
  let turnEnd: number | null = null
  for (const item of items) {
    if (item.kind === 'user') {
      turnStart = null
      turnEnd = null
      continue
    }
    const started =
      'startedAt' in item && typeof item.startedAt === 'number' ? item.startedAt : null
    const ended =
      started != null && 'durationMs' in item && typeof item.durationMs === 'number'
        ? started + item.durationMs
        : started
    if (started != null) turnStart = turnStart == null ? started : Math.min(turnStart, started)
    if (ended != null) turnEnd = turnEnd == null ? ended : Math.max(turnEnd, ended)
  }
  if (turnStart == null || turnEnd == null || turnEnd < turnStart) return null
  return turnEnd - turnStart
}

export function ChatTranscript({
  items,
  emptyLabel,
  thinkingLabel,
  toolInputLabel,
  toolOutputLabel,
  openFileLabel,
  previewAttachmentLabel,
  reviewLabel,
  runningLabel,
  readingLabel,
  filesReadLabel,
  usingSkillLabel,
  skillRequestLabel,
  answerLabel,
  totalDurationLabel,
  pendingApproval,
  pendingChoice,
  softChoice,
  approveLabel,
  rejectLabel,
  pendingEditsLabel,
  validationErrorsLabel,
  choiceLabels,
  error,
  bottomRef,
  skillNames,
  files,
  onApprove,
  onReject,
  onSubmitChoice,
  onDismissSoftChoice,
  editLabel,
  onEditUserMessage,
  onOpenSkill,
  onOpenFile,
  onOpenAttachment,
}: {
  items: ChatTranscriptItem[]
  emptyLabel: string
  thinkingLabel: string
  toolInputLabel: string
  toolOutputLabel: string
  openFileLabel: string
  previewAttachmentLabel?: string
  reviewLabel: string
  runningLabel: string
  readingLabel: string
  filesReadLabel: string
  usingSkillLabel: string
  skillRequestLabel: string
  answerLabel: string
  totalDurationLabel: string
  pendingApproval: Extract<SidecarServerMessage, { type: 'approvalNeeded' }> | null
  pendingChoice: PendingChoice | null
  softChoice: SoftChoicePrompt | null
  approveLabel: string
  rejectLabel: string
  pendingEditsLabel: string
  validationErrorsLabel: string
  choiceLabels: {
    submit: string
    dismiss: string
    selectHint: string
    selectHintMulti: string
    confirmHint: string
  }
  error: string | null
  bottomRef: RefObject<HTMLDivElement | null>
  skillNames: ReadonlySet<string>
  files: Array<{ path: string; name: string }>
  onApprove: () => void
  onReject: () => void
  onSubmitChoice: (payload: {
    selected: string[]
    mode: ParsedChoiceMode
    source: 'tool' | 'soft'
    requestId?: string
  }) => void
  onDismissSoftChoice: () => void
  editLabel: string
  onEditUserMessage: (messageId: string) => void
  onOpenSkill?: (skillName: string) => void
  onOpenFile?: (path: string) => void
  onOpenAttachment?: (attachment: ComposerAttachment) => void
}) {
  const toolChoiceMode: ParsedChoiceMode = pendingChoice?.allowMultiple ? 'multi' : 'single'
  const activeChoice = pendingChoice
    ? {
        question: pendingChoice.question,
        options: pendingChoice.options,
        mode: toolChoiceMode,
        source: 'tool' as const,
        requestId: pendingChoice.requestId,
      }
    : softChoice
      ? {
          question: undefined,
          options: softChoice.options,
          mode: softChoice.mode,
          source: 'soft' as const,
        }
      : null

  const selectHint =
    activeChoice?.mode === 'confirm'
      ? choiceLabels.confirmHint
      : activeChoice?.mode === 'multi'
        ? choiceLabels.selectHintMulti
        : choiceLabels.selectHint

  const totalMs = turnWallDurationMs(items)
  const totalLabel = formatDurationMs(totalMs)
  const showTotal =
    Boolean(totalLabel) &&
    !items.some(
      (item) =>
        (item.kind === 'thinking' && item.streaming) ||
        (item.kind === 'tool' && !item.done) ||
        item.id === 'streaming'
    )

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="space-y-2 p-2">
        {items.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">{emptyLabel}</p>
        ) : (
          items.map((item) => {
            if (item.kind === 'thinking') {
              return (
                <ChatThinkingRow
                  key={item.id}
                  text={item.text}
                  streaming={item.streaming}
                  label={thinkingLabel}
                  modelId={item.modelId}
                  durationMs={item.durationMs}
                />
              )
            }
            if (item.kind === 'tool') {
              return (
                <ChatToolRow
                  key={item.id}
                  name={item.name}
                  summary={item.summary}
                  input={item.input}
                  output={item.output}
                  error={item.error}
                  done={item.done}
                  modelId={item.modelId}
                  durationMs={item.durationMs}
                  inputLabel={toolInputLabel}
                  outputLabel={toolOutputLabel}
                  openFileLabel={openFileLabel}
                  reviewLabel={reviewLabel}
                  runningLabel={runningLabel}
                  readingLabel={readingLabel}
                  filesReadLabel={filesReadLabel}
                  usingSkillLabel={usingSkillLabel}
                  skillRequestLabel={skillRequestLabel}
                  answerLabel={answerLabel}
                />
              )
            }
            return (
              <ChatMessageRow
                key={item.id}
                role={item.kind}
                text={item.text}
                modelId={
                  item.kind === 'assistant' || item.kind === 'system' ? item.modelId : undefined
                }
                durationMs={
                  item.kind === 'assistant' || item.kind === 'system' ? item.durationMs : undefined
                }
                attachments={item.kind === 'user' ? item.attachments : undefined}
                skillNames={skillNames}
                files={files}
                openFileHint={openFileLabel}
                previewHint={previewAttachmentLabel}
                editLabel={item.kind === 'user' ? editLabel : undefined}
                onEdit={item.kind === 'user' ? () => onEditUserMessage(item.id) : undefined}
                onOpenSkill={onOpenSkill}
                onOpenFile={onOpenFile}
                onOpenAttachment={onOpenAttachment}
              />
            )
          })
        )}
        {showTotal ? (
          <p className="px-1 text-right font-mono text-[10px] text-muted-foreground tabular-nums">
            {totalDurationLabel.replace('{duration}', totalLabel)}
          </p>
        ) : null}
        {pendingApproval ? (
          <ChatApprovalCard
            approval={pendingApproval}
            approveLabel={approveLabel}
            rejectLabel={rejectLabel}
            pendingEditsLabel={pendingEditsLabel}
            validationErrorsLabel={validationErrorsLabel}
            onApprove={onApprove}
            onReject={onReject}
          />
        ) : null}
        {activeChoice && !pendingApproval ? (
          <ChatChoiceCard
            question={activeChoice.question}
            options={activeChoice.options}
            mode={activeChoice.mode}
            labels={{
              submit: choiceLabels.submit,
              dismiss: choiceLabels.dismiss,
              selectHint,
            }}
            onSubmit={(selected) =>
              onSubmitChoice({
                selected,
                mode: activeChoice.mode,
                source: activeChoice.source,
                requestId: activeChoice.source === 'tool' ? activeChoice.requestId : undefined,
              })
            }
            onDismiss={activeChoice.source === 'soft' ? onDismissSoftChoice : undefined}
          />
        ) : null}
        {error ? (
          <p className="text-[10px] text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  )
}
