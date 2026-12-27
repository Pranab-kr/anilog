// Client-side routing preserves SWR and Zustand. A new document prevents the
// next account from inheriting library data or late responses from this one.
let channel: BroadcastChannel | undefined;

export function navigateAfterAuth(path: "/" | "/login") {
  try {
    channel?.postMessage("changed");
  } finally {
    window.location.replace(path);
  }
}

export function watchSessionChanges() {
  const reload = () => window.location.reload();
  const onRestore = (event: PageTransitionEvent) => {
    if (event.persisted) reload();
  };
  // Post and listen on the same channel object so the sender never reloads
  // itself in the middle of its redirect.
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel("anilog-session");
    channel.addEventListener("message", reload);
  }
  window.addEventListener("pageshow", onRestore);
  return () => {
    channel?.close();
    channel = undefined;
    window.removeEventListener("pageshow", onRestore);
  };
}
