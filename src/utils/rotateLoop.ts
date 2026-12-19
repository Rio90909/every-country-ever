// V7.42 Rotate Earth frame logic, shared by GPU and software-GL paths.
// Selection/highlight must not silently cancel a Rotate Earth the user
// turned on; only reduced-motion, a camera flight, or turning it off stops it.
export function shouldAutoRotate(opts: {
  rotateEnabled: boolean;
  videoMotion: boolean;
  reducedMotion: boolean;
  activeFlight: boolean;
}): boolean {
  return (opts.rotateEnabled || opts.videoMotion) && !opts.reducedMotion && !opts.activeFlight;
}

/** Software-GL renders one frame per request; keep requesting while rotating. */
export function softwareFrameShouldContinue(opts: {
  rotating: boolean;
  activeFlight: boolean;
  flightPaused: boolean;
  dirty: boolean;
}): boolean {
  return opts.dirty || opts.rotating || (opts.activeFlight && !opts.flightPaused);
}
