// Row ids are primary keys shared by every user, so the time alone is not
// enough: two fans saving in the same millisecond would get the same id, and
// the server refuses the second diary.
export function newId(prefix = '') {
  let random = '';
  while (random.length < 10) random += Math.random().toString(36).slice(2);
  return `${prefix}${Date.now()}-${random.slice(0, 10)}`;
}
