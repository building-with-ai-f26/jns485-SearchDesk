// Neutral wording for review flags. Claude sometimes calls the deal info "the teaser", but users may paste
// any deal details (a teaser, a listing, financials), so the app says "the deal info" instead.
// Wording only: this never changes a number or which field a flag points to.
export function neutralDealWording(text) {
  if (typeof text !== "string") return text;
  return text
    .replace(/\b(the|this|a)\s+teaser\b/gi, (m, word) => (word[0] === word[0].toUpperCase() ? "The" : "the") + " deal info")
    .replace(/\bteasers\b/gi, (m) => (m[0] === "T" ? "Deal info" : "deal info"))
    .replace(/\bteaser\b/gi, (m) => (m[0] === "T" ? "Deal info" : "deal info"));
}
