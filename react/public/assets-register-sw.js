if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');

      const reloadOnControllerChange = () => {
        if (sessionStorage.getItem('alexandra-sw-reloaded') === 'true') return;
        sessionStorage.setItem('alexandra-sw-reloaded', 'true');
        window.location.reload();
      };

      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.addEventListener('controllerchange', reloadOnControllerChange, { once: true });
      }

      const watchForUpdate = () => {
        if (!registration.waiting) return;
        if (navigator.serviceWorker.controller) {
          navigator.serviceWorker.addEventListener('controllerchange', reloadOnControllerChange, { once: true });
        }
      };

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed') watchForUpdate();
        });
      });

      await registration.update();
    } catch (error) {
      console.error('No se pudo registrar el service worker:', error);
    }
  });
}
