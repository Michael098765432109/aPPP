var videoAssetPrefix = typeof window !== 'undefined' && window.VIDEO_ASSET_PREFIX
  ? window.VIDEO_ASSET_PREFIX.replace(/\/$/, '')
  : '';
var videoAudioVariant = '';

if (typeof document !== 'undefined') {
  var videoCapability = document.createElement('video');
  var supportsAac = videoCapability.canPlayType('audio/mp4; codecs="mp4a.40.2"');
  var supportsMp3InMp4 = videoCapability.canPlayType('video/mp4; codecs="avc1.64001f, mp4a.6B"');
  if (!supportsAac && supportsMp3InMp4) {
    videoAudioVariant = '_mp3';
  }
}

var alexandraVideos = [
  {
    src: `${videoAssetPrefix}/videos/WhatsApp Video 2026-12-15 at 7.16.32 PM_sin_cierre_tiktok${videoAudioVariant}.mp4`,
    title: 'Lo que siento por ti',
    caption: 'Te amo; quería encontrar una forma de decírtelo.',
    poster: ''
  },
  {
    src: `${videoAssetPrefix}/videos/WhatsApp Video 2026-12-15 at 7.16.33 PM_sin_cierre_tiktok${videoAudioVariant}.mp4`,
    title: 'Me gustaría estar contigo',
    caption: 'Comparto esto con cariño, sin pedirte una respuesta inmediata.',
    poster: ''
  },
  {
    src: `${videoAssetPrefix}/videos/WhatsApp Video 2026-12-15 at 7.16.34 PM_sin_cierre_tiktok${videoAudioVariant}.mp4`,
    title: 'Una invitación a reflexionar',
    caption: 'Míralo a tu ritmo y piensa en lo que tú deseas.',
    poster: ''
  },
  {
    src: `${videoAssetPrefix}/videos/WhatsApp Video 2026-12-15 at 7.16.34 PM (1)_sin_cierre_tiktok${videoAudioVariant}.mp4`,
    title: 'Lo que me gustaría construir',
    caption: 'Si algún día también lo quieres, me gustaría intentarlo juntos.',
    poster: ''
  },
  {
    src: `${videoAssetPrefix}/videos/reflexion${videoAudioVariant}.mp4`,
    title: 'Una reflexión para ti',
    caption: 'Tómate el tiempo que necesites; tu decisión importa.',
    poster: ''
  }
];

if (typeof window !== 'undefined') {
  window.VIDEOS = alexandraVideos;
} else if (typeof self !== 'undefined') {
  self.VIDEOS = alexandraVideos;
}
