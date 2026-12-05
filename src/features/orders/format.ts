const orderTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});

export function formatOrderTime(value: string) {
  return orderTime.format(new Date(value));
}
