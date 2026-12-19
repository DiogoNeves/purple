// HTTP chunks can split a UTF-8 character or contain multiple event lines.
export async function* lines(body) {
  let tail = '';
  for await (const chunk of body.pipeThrough(new TextDecoderStream())) {
    const parts = (tail + chunk).split('\n');
    tail = parts.pop();
    yield* parts;
  }
  if (tail) yield tail;
}

export async function readPlan(body, onPreview, onUsage) {
  for await (const line of lines(body)) {
    const event = JSON.parse(line);
    if (event.usage) onUsage?.(event);
    if (event.graph) return event;
    if (event.preview) onPreview(event.preview);
  }
  throw new Error('Generation stopped. Your saved decisions are unchanged. Try again.');
}
