export function Wordmark() {
  return (
    <svg className="brand" viewBox="0 0 183 36" role="img" aria-label="ROAM" fill="currentColor">
      <g transform="translate(8 2) skewX(-14)" fillRule="evenodd">
        <path d="M0 0h8v32H0zm13 0h8v32h-8zm13 0h8v32h-8z" />
        <path d="M43 0h16c9 0 13 4.2 13 10.9 0 4.5-2 8-6.1 9.9L73 32H61.8l-5.7-9.5h-3.5V32H43zm9.6 8v6.9h6c2.4 0 3.9-1.3 3.9-3.5C62.5 9.2 61 8 58.6 8z" />
        <path d="M91.5-.6C102.4-.6 109 6.2 109 16s-6.6 16.6-17.5 16.6S74 25.8 74 16 80.6-.6 91.5-.6zm0 8.6C87 8 84 11.3 84 16s3 8 7.5 8 7.5-3.3 7.5-8-3-8-7.5-8z" />
        <path d="M118.8 0h11.1L142 32h-10.5l-1.8-5.3h-11.1l-1.8 5.3H106.6zm5.4 9.7-3.4 10h6.6z" />
        <path d="M143 0h10.9l6.2 12 6.2-12H177v32h-9.4V15l-7.4 13h-.5l-7.4-13v17H143z" />
      </g>
    </svg>
  )
}

export function Title() {
  return (
    <h1>Will it fit?
      <svg className="rays" viewBox="0 0 57 53" fill="currentColor" aria-hidden="true">
        <path d="M3 26Q0 26 1 21L6 3Q8 -2 13 1Q16 3 14 8L7 24Q6 27 3 26Z" />
        <path d="M14 33Q11 30 15 26L33 8Q38 4 41 9Q43 12 39 16L20 33Q16 36 14 33Z" />
        <path d="M22 46Q21 42 27 41L50 36Q57 35 56 42Q56 45 51 46L26 49Q22 49 22 46Z" />
      </svg>
    </h1>
  )
}
