'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'

// Full-bleed blurred page background that stays invisible until its image
// has fully loaded, then fades in over whatever backdrop is already there —
// rather than popping in the moment it arrives. If the image fails, it
// simply stays hidden and the theme's backdrop remains. children (e.g. a
// tint layer) sit over the image and fade in with it. Callers should pass
// key={src} so a changed image starts its own fade.
export function FadeInBackground({ src, blur, children }: { src: string; blur: number; children?: ReactNode }) {
  const imgRef = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState(false)

  // onLoad alone isn't enough: a cached image can finish before hydration,
  // and onLoad then never fires (confirmed on a plain reload) — which
  // would leave the background hidden forever.
  useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth > 0) setLoaded(true)
  }, [])

  return (
    // The fade is on this wrapper, not the image, so the browser can fade
    // the already-blurred result instead of re-blurring it every frame.
    <div
      className={`fixed inset-0 z-0 overflow-hidden transition-opacity duration-700 ease-in-out will-change-[opacity] motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
      aria-hidden="true"
    >
      {/* object-cover matches whichever of width/height the viewport
          constrains and stays centered. blur is the stored 1-100 strength,
          mapped linearly onto a 0-40px radius; scale-105 hides the softened
          edge the blur pushes just past the image's bounds. */}
      <Image
        ref={imgRef}
        src={src}
        alt=""
        fill
        sizes="100vw"
        priority
        onLoad={() => setLoaded(true)}
        className="object-cover scale-105"
        style={{ filter: `blur(${(blur / 100) * 40}px)` }}
      />
      {children}
    </div>
  )
}
