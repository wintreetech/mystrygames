export function returnPath(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001F\u007F]/.test(value)) return "/profile";
  return value.slice(0, 400);
}

export function pageTitle(value: string) {
  return value.split("-").map(word => word ? word[0].toUpperCase() + word.slice(1) : word).join(" ");
}
