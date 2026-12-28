import type {
  ResultImage,
  ToolOutcome,
  ToolStatus,
} from '../../history/types';
import type {
  RawContentBlock,
  RawResultPart,
  RawToolResultBlock,
  RawToolUseResult,
} from '../../history/utils/claudeRawUtils';

export const nonEmpty = (value: string | undefined): string | undefined => {
  return value != null && value.length > 0 ? value : undefined;
};

const isResultPartList = (
  value: string | readonly RawResultPart[] | RawResultPart | undefined,
): value is readonly RawResultPart[] => {
  return Array.isArray(value);
};

const resultPartText = (part: RawResultPart): string => {
  if (part.text != null) {
    return part.text;
  }

  if (part.url != null) {
    const text: string = [
      part.title,
      part.url,
      part.page_age,
    ]
      .filter(Boolean)
      .join('\n');
    return text;
  }

  if (typeof part.content === 'string') {
    return part.content;
  }

  if (isResultPartList(part.content)) {
    return partText(part.content);
  }

  if (part.content != null && typeof part.content === 'object') {
    return resultPartText(part.content);
  }

  return '';
};

const partText = (parts: readonly RawResultPart[]): string => {
  const texts = parts
    .map(resultPartText)
    .filter((text) => {
      return text.length > 0;
    });

  return texts.join('\n\n');
};

export const attachedImages = (blocks: readonly RawContentBlock[]): readonly ResultImage[] => {
  return blocks
    .flatMap((block) => {
      if (block.type !== 'image') {
        return [];
      }

      const { source } = block;

      const pair = source?.media_type == null
        ? []
        : [{
            mediaType: source.media_type,
            data: source.data,
            url: source.url,
          }];
      return pair;
    });
};

const partImages = (parts: readonly RawResultPart[]): readonly ResultImage[] => {
  return parts
    .flatMap((part) => {
      const { source } = part;

      if (source?.media_type == null) {
        return [];
      }

      const pair = [{
        mediaType: source.media_type,
        data: source.data,
        url: source.url,
      }];
      return pair;
    });
};

const outcomeStatus = (block: RawToolResultBlock, sideChannel: RawToolUseResult | undefined): ToolStatus => {
  if (block.is_error === true) {
    return 'error';
  }

  return sideChannel?.interrupted === true ? 'interrupted' : 'ok';
};

const outcomeText = (content: RawToolResultBlock['content']): string => {
  if (typeof content === 'string') {
    return content;
  }

  if (isResultPartList(content)) {
    return partText(content);
  }

  return resultPartText(content ?? {});
};

export const outcomeFromBlock = (
  block: RawToolResultBlock,
  sideChannel: RawToolUseResult | undefined,
): ToolOutcome => {
  const { content } = block;
  const parts = isResultPartList(content) ? content : [];
  const text = outcomeText(content);
  const images = partImages(parts);
  const patch = (sideChannel?.structuredPatch ?? [])
    .flatMap((hunk) => {
      const lines = hunk.lines ?? [];

      const pair = lines.length > 0
        ? [
            {
              oldStart: hunk.oldStart ?? 0,
              oldLines: hunk.oldLines ?? lines.length,
              newStart: hunk.newStart ?? 0,
              newLines: hunk.newLines ?? lines.length,
              lines,
            },
          ]
        : [];
      return pair;
    });
  const status = outcomeStatus(block, sideChannel);

  const toolOutcome: ToolOutcome = {
    toolUseId: block.tool_use_id ?? '',
    status,
    text: nonEmpty(text),
    images,
    patch: patch.length > 0 ? patch : undefined,
    stdout: nonEmpty(sideChannel?.stdout),
    stderr: nonEmpty(sideChannel?.stderr),
    filePath: nonEmpty(sideChannel?.filePath),
  };
  return toolOutcome;
};
