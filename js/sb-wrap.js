/* Englirise: make the Supabase client use the page's fetch wrapper.
   supabase-js keeps the fetch function it saw when the client was created, so the
   queue, the timeout and the last-saved-copy in net-cache never covered the app's
   own queries: a network failure reached the page as a bare "TypeError: Failed to
   fetch" and the screen showed an error state. Pointing the client's fetch at
   window.fetch resolves it on every call, so the wrapper applies. */
(function () {
  "use strict";
  if (window.__sbWrapped) return;
  function wrap(client) {
    if (!client || !client.rest || client.rest.fetch === window.fetch) return false;
    var viaWindow = function (input, init) { return window.fetch(input, init); };
    try { client.rest.fetch = viaWindow; } catch (e) {}
    try { if (client.auth) client.auth.fetch = viaWindow; } catch (e) {}
    try { if (client.storage) client.storage.fetch = viaWindow; } catch (e) {}
    return true;
  }
  if (wrap(window.__sb)) { window.__sbWrapped = true; return; }
  var tries = 0;
  var iv = setInterval(function () {
    tries++;
    if (wrap(window.__sb)) { window.__sbWrapped = true; clearInterval(iv); return; }
    if (tries > 40) clearInterval(iv);
  }, 250);
})();
