// Function For Bind The Short Words
export function bindShortWords(text:string):string {
  return text.replace(/(^|\s)([kvszaouiKVSZAOUI])\s+/g, "$1$2 ")
}
