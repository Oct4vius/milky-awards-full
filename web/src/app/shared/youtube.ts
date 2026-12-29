const YOUTUBE_ID = /^[\w-]{11}$/;

/** The address that plays a video inside a page, or null if the id is not one. */
export function youtubePlayer(id: string, options = ''): string | null {
  if (!YOUTUBE_ID.test(id)) return null; // it goes into an address: nothing else fits
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0${options}`;
}
