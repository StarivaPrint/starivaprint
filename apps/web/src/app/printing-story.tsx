export function PrintingStory() {
  return (
    <svg
      className="printing-story"
      viewBox="0 0 680 560"
      role="img"
      aria-label="Садовая бирка печатается слоями, затем встаёт в грядку"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="story-metal" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f8f8f7" />
          <stop offset="1" stopColor="#b8bbc0" />
        </linearGradient>
        <linearGradient id="story-wood" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#c99662" />
          <stop offset="1" stopColor="#8f623c" />
        </linearGradient>
        <linearGradient id="story-leaf" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#a9c985" />
          <stop offset="1" stopColor="#496f3f" />
        </linearGradient>
        <pattern
          id="story-layers"
          width="8"
          height="7"
          patternUnits="userSpaceOnUse"
        >
          <rect width="8" height="7" fill="#c9784e" />
          <path d="M0 1.2H8" stroke="#9f5a3b" strokeWidth="1" opacity=".48" />
        </pattern>
        <filter id="story-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow
            dx="0"
            dy="11"
            stdDeviation="8"
            floodColor="#3f2718"
            floodOpacity=".22"
          />
        </filter>
        <clipPath id="story-tag-clip">
          <path d="M22 58C22 25 39 8 60 8C81 8 98 25 98 58V101Q98 108 91 108H73V161L60 182L47 161V108H29Q22 108 22 101Z" />
        </clipPath>
      </defs>

      <circle cx="596" cy="88" r="118" fill="#ffe5d5" opacity=".5" />
      <circle cx="78" cy="466" r="132" fill="#dfe9dc" opacity=".52" />
      <path
        className="story-flight-path"
        d="M214 180C296 52 430 76 516 250"
        fill="none"
        stroke="#ff642c"
        strokeWidth="3"
        strokeDasharray="4 13"
        strokeLinecap="round"
      />

      <text className="story-step step-print" x="54" y="43">
        печатаем слой за слоем
      </text>
      <text className="story-step step-move" x="54" y="43">
        переносим в грядку
      </text>
      <text className="story-step step-done" x="54" y="43">
        готово к сезону
      </text>

      <g className="story-printer">
        <ellipse
          cx="205"
          cy="319"
          rx="142"
          ry="24"
          fill="#161619"
          opacity=".07"
        />
        <rect
          x="69"
          y="76"
          width="18"
          height="216"
          rx="9"
          fill="url(#story-metal)"
        />
        <rect
          x="299"
          y="76"
          width="18"
          height="216"
          rx="9"
          fill="url(#story-metal)"
        />
        <rect x="61" y="68" width="264" height="18" rx="9" fill="#25262b" />
        <rect x="96" y="271" width="194" height="18" rx="7" fill="#24252a" />
        <rect x="108" y="265" width="170" height="8" rx="4" fill="#55575e" />
        <circle cx="309" cy="102" r="5" fill="#ff642c" />
        <g className="story-print-head">
          <rect x="158" y="86" width="70" height="42" rx="11" fill="#2f3036" />
          <rect x="170" y="94" width="46" height="13" rx="6" fill="#484a51" />
          <path d="M185 128H201L197 146H189Z" fill="#ff8b52" />
          <path
            className="story-nozzle-beam"
            d="M193 145V168"
            stroke="#ff642c"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      </g>

      <g className="story-garden">
        <ellipse cx="510" cy="341" rx="133" ry="39" fill="#4b2f21" />
        <ellipse cx="510" cy="330" rx="124" ry="31" fill="#63402a" />
        <path
          d="M397 329C421 319 444 327 466 321C493 314 515 321 538 315C568 307 602 318 623 331V352H397Z"
          fill="#39261c"
          opacity=".54"
        />
        <g className="story-plants">
          <path
            d="M431 319C408 292 400 267 407 242C432 257 443 283 431 319Z"
            fill="url(#story-leaf)"
          />
          <path
            d="M442 318C445 285 459 260 481 246C486 278 473 303 442 318Z"
            fill="#6f9558"
          />
          <path
            d="M595 322C614 293 620 266 612 241C588 258 581 288 595 322Z"
            fill="#668c51"
          />
          <path
            d="M582 319C577 286 563 264 542 250C538 282 551 305 582 319Z"
            fill="url(#story-leaf)"
          />
          <path
            d="M512 315C507 286 512 264 526 248C536 275 531 298 512 315Z"
            fill="#789f5f"
          />
        </g>
        <ellipse
          className="story-soil-ripple"
          cx="516"
          cy="327"
          rx="45"
          ry="10"
          fill="none"
          stroke="#d9a06c"
          strokeWidth="3"
        />
        <path
          d="M379 347H641V447Q641 458 630 458H390Q379 458 379 447Z"
          fill="url(#story-wood)"
        />
        <path
          d="M379 365H641M397 401C444 390 480 412 526 399C566 388 599 405 641 394M397 435C449 424 495 442 548 430C585 421 612 433 641 426"
          fill="none"
          stroke="#6f452a"
          strokeWidth="3"
          opacity=".38"
        />
        <rect x="379" y="347" width="262" height="12" rx="5" fill="#d4a16d" />
      </g>

      <g transform="translate(145 100)">
        <g className="story-tag-motion" filter="url(#story-shadow)">
          <path
            className="story-tag-outline"
            d="M22 58C22 25 39 8 60 8C81 8 98 25 98 58V101Q98 108 91 108H73V161L60 182L47 161V108H29Q22 108 22 101Z"
            fill="#f2c0a0"
            opacity=".38"
          />
          <g clipPath="url(#story-tag-clip)">
            <rect
              className="story-tag-fill"
              x="0"
              y="0"
              width="120"
              height="190"
              fill="url(#story-layers)"
            />
          </g>
          <path
            d="M22 58C22 25 39 8 60 8C81 8 98 25 98 58V101Q98 108 91 108H73V161L60 182L47 161V108H29Q22 108 22 101Z"
            fill="none"
            stroke="#8f4f34"
            strokeWidth="2"
            opacity=".42"
          />
          <g className="story-tag-leaf">
            <path
              d="M60 55C56 73 56 91 61 107"
              fill="none"
              stroke="#f6ead8"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M58 73C45 67 38 56 38 45C51 47 59 58 58 73Z"
              fill="#f6ead8"
            />
            <path
              d="M62 73C75 66 81 55 81 44C68 47 61 58 62 73Z"
              fill="#f6ead8"
            />
            <path
              d="M60 55C51 47 49 37 51 28C61 33 64 44 60 55Z"
              fill="#f6ead8"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
