function toDate(value: Date | string) {
  return value instanceof Date ? value : new Date(value);
}

function pad(value: number) {
  return `${value}`.padStart(2, "0");
}

export function formatTime24(value: Date | string | null | undefined) {
  if (!value) {
    return "";
  }

  const date = toDate(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatTime12(value: Date | string | null | undefined) {
  if (!value) {
    return "";
  }

  const date = toDate(value);
  const hours = date.getHours();
  const minutes = pad(date.getMinutes());
  const suffix = hours >= 12 ? "pm" : "am";
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${minutes} ${suffix}`;
}

export function formatDateLabel(value: Date | string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(toDate(value));
}

export function formatDateNumericLabel(value: Date | string | null | undefined) {
  if (!value) {
    return "";
  }

  const date = toDate(value);

  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
}

export function formatDateTimeLabel(value: Date | string | null | undefined) {
  if (!value) {
    return "";
  }

  const date = toDate(value);

  return `${new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)} · ${formatTime24(date)}`;
}

export function formatDateInputValue(value: Date | string | null | undefined) {
  if (!value) {
    return "";
  }

  return toDateInputValue(value);
}

export function toDateInputValue(value: Date | string | null | undefined) {
  if (!value) {
    return "";
  }

  const date = toDate(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toTimeInputValue(value: Date | string | null | undefined) {
  return formatTime24(value);
}
