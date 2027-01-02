// Notices are plain text, so older apps can show them too. A line followed by
// "- " lines is a heading with a list; everything else is a paragraph.
export function noticeBlocks(body) {
  const blocks = [];
  const lines = body.split('\n').map((line) => line.trim());
  lines.forEach((line, i) => {
    if (!line) return;
    if (!line.startsWith('- ')) {
      const isHeading = !!lines[i + 1]?.startsWith('- ');
      blocks.push(isHeading ? { heading: line, items: [] } : { text: line });
      return;
    }
    if (!blocks.at(-1)?.items) blocks.push({ items: [] });
    blocks.at(-1).items.push(line.slice(2));
  });
  return blocks;
}

export const noticeDate = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
};
