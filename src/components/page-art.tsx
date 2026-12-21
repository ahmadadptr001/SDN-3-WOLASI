// Motif dekoratif pada sampul. Rute dan peta sebenarnya ada di Petunjuk Arah.
export function LocationArt() {
  return (
    <svg
      viewBox="0 0 640 324"
      fill="none"
      className="map-sketch"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <path fill="#f2eee6" d="M0 0h640v324H0z" />
      <path
        fill="#dbead8"
        d="m27 15 96-23 32 85-67 31-49-42zM490 136l178-96v133l-148 42zM169 315l83-64 45 92H161z"
      />
      <path d="M-17 239C96 167 178 235 254 144S320 11 348-28" stroke="#cae7f3" strokeWidth="32" />
      <g stroke="white" strokeWidth="6">
        <path d="M20 0 65 128 27 142M125-18l25 62 90-32m-90 32 53 126m-78-83 80-30M51 242l41 106m-78-34 201-85m-71 94 106-82m-30-70 51 68m-75 79 79-66m127-168 203 204m-91-21 22 82m-130-57 10 43m59-19 111-52m43-58-47-97M525 37l-21-52M552 0l75 158" />
        <path d="M294 243 203-8m20 53 139-51M279 83l153-44 99 97m13-14-40-39m75 32L662 73M105 119l22 56m334 100L617 224m-96 87 30-11m-8-15 16 55" />
      </g>
      <g stroke="#fff" strokeWidth="17">
        <path d="M-26 168 188 81 431-9M74-42 182 242l88 106M-27 287l181-71 105-31 260 65 155-50M349 348l50-143L591-19M382-13l120 134 178-101" />
      </g>
      <path
        d="M99 238c22-47 83-70 135-35s108 84 178 46"
        stroke="#cc2435"
        strokeWidth="3.5"
        strokeDasharray="6 10"
        strokeLinecap="round"
      />
      <ellipse cx="412" cy="251" rx="21" ry="5" fill="#85333d" opacity=".17" />
    </svg>
  )
}

export function PaperPlane() {
  return (
    <svg
      viewBox="0 0 200 112"
      fill="none"
      className="paper-plane"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M7 99C53 58 85 112 111 85C135 62 92 52 96 76S136 86 157 51"
        stroke="#c84847"
        strokeWidth="2.3"
        strokeDasharray="4 7"
      />
      <path d="m144 37 47-30-13 52-14-16-7 8-1-12z" fill="#fff" stroke="#c30d28" strokeWidth="2" />
      <path d="m157 50-1-11 35-32-27 36z" fill="#ffb9ad" />
      <path d="m191 7-35 32 1 11 7-7m-20-6 12 2m8 4 27-36-13 52z" stroke="#c30d28" strokeWidth="2" />
    </svg>
  )
}

export function Underline() {
  return (
    <svg viewBox="0 0 200 22" preserveAspectRatio="none" className="pencil-line" aria-hidden="true">
      <path d="M1 16C30 4 139-5 195 6c5 1 4 5-3 5C121 5 51 14 8 20c-4 1-10-2-7-4Z" fill="#efb137" />
      <path d="M73 18c28-5 85-7 105-3-30-1-79 1-102 6Z" fill="#f6c05e" />
    </svg>
  )
}

export function SunRays() {
  return (
    <svg
      viewBox="0 0 72 72"
      className="sun-rays"
      fill="none"
      stroke="#e6a125"
      strokeWidth="5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 43 31 49M25 12l18 23M60 6l-3 20" />
    </svg>
  )
}
