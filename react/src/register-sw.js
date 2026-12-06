const musicScript = document.createElement('script');
musicScript.src = '/assets-music.js';
export const musicReady = new Promise((resolve, reject) => {
  musicScript.addEventListener('load', resolve, { once: true });
  musicScript.addEventListener('error', () => {
    reject(new Error('No se pudo cargar el reproductor compartido.'));
  }, { once: true });
});
window.AlexandraMusicReady = musicReady;
musicReady.catch((error) => {
  console.error(error);
});
document.head.appendChild(musicScript);

const registrationScript = document.createElement('script');
registrationScript.src = '/assets-register-sw.js';
document.head.appendChild(registrationScript);
