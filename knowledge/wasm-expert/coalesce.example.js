// Page side: keep only one worker request in flight; newest params win.
function makeScheduler(send) {
  let busy = false, pending = null;
  return {
    request(params) { if (busy) { pending = params; return; } busy = true; send(params); },
    done() { busy = false; if (pending) { const p = pending; pending = null; this.request(p); } },
  };
}
