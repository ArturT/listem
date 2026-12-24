var CACHE_NAME = 'listem-v10';

self.addEventListener('install', function(event) {
  // Do not wait until all tabs with the previous version are closed
  self.skipWaiting();

  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      // Skip HTTP cache, GitHub Pages lets browsers reuse a page for 10 minutes
      return cache.add(new Request(self.registration.scope, { cache: 'reload' }));
    })
  );
});

self.addEventListener('activate', function(event) {
  var cacheWhitelist = [CACHE_NAME];

  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

function fetchAndCache(request, options) {
  return fetch(request, options).then(function(response) {
    // Check if we received a valid response
    if (!response || response.status !== 200 || response.type !== 'basic') {
      return response;
    }

    // IMPORTANT: Clone the response. A response is a stream and because we want
    // the browser to consume the response as well as the cache consuming the
    // response, we need to clone it so we have two streams.
    var responseToCache = response.clone();

    caches.open(CACHE_NAME).then(function(cache) {
      cache.put(request, responseToCache);
    });

    return response;
  });
}

self.addEventListener('fetch', function(event) {
  var request = event.request;

  // Leave other origins (Firebase, Google Fonts) to the browser
  if (request.method !== 'GET' || request.url.indexOf(self.location.origin) !== 0) {
    return;
  }

  // Pages: network first, so that a new version is visible right after deploy.
  // Cache is used only when offline. "no-cache" makes the browser ask the server
  // if its own copy of the page is still up to date.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetchAndCache(request, { cache: 'no-cache' }).catch(function() {
        return caches.match(self.registration.scope);
      })
    );
    return;
  }

  // Other files: cache first, their names change together with their content
  event.respondWith(
    caches.match(request).then(function(response) {
      return response || fetchAndCache(request);
    })
  );
});
