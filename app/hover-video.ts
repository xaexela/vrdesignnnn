export function mountHoverVideo(surface: HTMLElement, src: string) {
  const video = document.createElement("video");
  video.className = "hover-video";
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  video.src = src;
  surface.append(video);
  let playback = 0;

  function play() {
    const request = ++playback;
    video.play().then(() => {
      if (request === playback && !video.paused) video.dataset.playing = "";
    }, () => {});
  }

  function pause() {
    playback++;
    video.pause();
    delete video.dataset.playing;
  }

  return {
    play,
    pause,
    remove: () => {
      pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
    },
    frame: (width: number, height: number) => {
      if (!video.hasAttribute("data-playing") || video.readyState < 2) return;
      const capture = document.createElement("canvas");
      capture.width = width;
      capture.height = height;
      const context = capture.getContext("2d");
      if (!context) return;
      context.drawImage(video, 0, 0, width, height);
      const image = new Image(width, height);
      image.src = capture.toDataURL("image/webp", .9);
      return image;
    },
  };
}

export type HoverVideo = ReturnType<typeof mountHoverVideo>;
