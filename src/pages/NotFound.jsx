
import React, { useEffect } from 'react'
import useWithoutHeadTags from '../hooks/useWithoutHeadTags'

export default function NotFound() {
  // The site-wide meta keywords from index.html do not belong on the 404 page.
  useWithoutHeadTags('meta[name="keywords"]')
  // Head tags for this page while it is open: robots "noindex, nofollow" and its own meta description.
  useEffect(() => {
    const restore = [
      ['meta[name="robots"]', 'noindex, nofollow'],
      ['meta[name="description"]', "Oops! The page you're looking for couldn't be found. Discover HireScop's AI-powered recruitment software for smarter, faster and simpler hiring."],
    ].map(([selector, content]) => {
      const el = document.head.querySelector(selector)
      if (!el) return () => {}
      const previous = el.getAttribute('content')
      el.setAttribute('content', content)
      return () => el.setAttribute('content', previous ?? '')
    })
    return () => restore.forEach((undo) => undo())
  }, [])

  // The 404 page has no canonical URL: take the site-wide canonical tag out while it is open.
  useWithoutHeadTags('link[rel="canonical"]')

  const goBack = () => {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      window.location.href = '/'
    }
  }

  return (
    <main className="notfound-page">
      <style>{`
        .notfound-page {
          /* The site footer has a 2.5rem top margin (mt-10) that would show as a pale gap under this page.
             Pull the page down over it and add the same amount of padding back, so the lavender runs right
             up to the footer's top border. The page is also one header-height (4rem) shorter than the screen. */
          --nf-footer-gap: 2.5rem;
          min-height: calc(100vh - 4rem);
          margin-bottom: calc(-1 * var(--nf-footer-gap));
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 35px 35px calc(35px + var(--nf-footer-gap));
          background: #f5f3ff;
          color: #19172b;
          font-family: Inter, system-ui, sans-serif;
          overflow: hidden;
          position: relative;
        }

        .notfound-page * {
          box-sizing: border-box;
        }

        .notfound-panel {
          width: 100%;
          max-width: 1240px;
          min-height: 650px;
          display: grid;
          grid-template-columns: 0.9fr 1.1fr;
          align-items: center;
          position: relative;
          overflow: hidden;
          /* No card: the content sits directly on the page background. */
          background: transparent;
        }

        .notfound-content {
          position: relative;
          z-index: 3;
          padding: 75px 0 75px 75px;
          animation: nf-appear .7s ease both;
        }

        .notfound-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 13px;
          border-radius: 30px;
          background: #f0edff;
          color: #795cda;
          font-size: 11px;
          font-weight: 750;
          letter-spacing: 1px;
        }

        .notfound-eyebrow span {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #8768e9;
        }

        .notfound-heading {
          margin: 25px 0 15px;
          max-width: 440px;
          font-size: clamp(35px, 4vw, 51px);
          line-height: 1.13;
          letter-spacing: -2.4px;
          font-weight: 760;
          color: #201c35;
        }

        .notfound-heading span {
          color: #7959df;
        }

        .notfound-description {
          max-width: 390px;
          margin: 0;
          color: #817d94;
          font-size: 14px;
          line-height: 1.9;
        }

        .notfound-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 13px;
          margin-top: 32px;
        }

        .notfound-home {
          min-height: 48px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 0 22px;
          border-radius: 10px;
          background: linear-gradient(110deg, #7958e4, #5578eb);
          color: white;
          text-decoration: none;
          font-size: 13px;
          font-weight: 650;
          box-shadow: 0 7px 20px #7559dc30;
          transition: transform .2s, box-shadow .2s;
        }

        .notfound-home:hover {
          transform: translateY(-3px);
          box-shadow: 0 11px 25px #7559dc45;
        }

        .notfound-back {
          min-height: 48px;
          padding: 0 19px;
          border: 1px solid #e9e5f3;
          border-radius: 10px;
          background: #fff;
          color: #55506b;
          font-size: 13px;
          font-weight: 650;
          cursor: pointer;
          transition: background .2s;
        }

        .notfound-back:hover {
          background: #f6f3ff;
        }

        /* Large 404 composition */

        .notfound-visual {
          min-height: 650px;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          /* Soft glow that fades to nothing, so the visual has no visible edge against the page. */
          background:
            radial-gradient(closest-side at 55% 48%, rgba(222, 215, 255, .8) 0%, rgba(222, 215, 255, .35) 55%, rgba(222, 215, 255, 0) 100%);
        }

        .notfound-visual::before {
          content: '';
          position: absolute;
          width: 460px;
          height: 460px;
          border: 1px solid rgba(130, 102, 224, .15);
          border-radius: 50%;
        }

        .notfound-visual::after {
          content: '';
          position: absolute;
          width: 350px;
          height: 350px;
          border: 1px dashed rgba(130, 102, 224, .23);
          border-radius: 50%;
        }

        .notfound-number {
          position: relative;
          z-index: 2;
          margin: 0;
          font-size: clamp(180px, 24vw, 300px);
          line-height: .9;
          letter-spacing: -.105em;
          padding-right: .105em;
          font-weight: 850;
          color: transparent;
          background: linear-gradient(
            145deg,
            #a38af3 5%,
            #7959e2 48%,
            #4779e9 100%
          );
          -webkit-background-clip: text;
          background-clip: text;
          filter: drop-shadow(0 17px 12px rgba(100, 76, 191, .13));
          animation: nf-number 5s ease-in-out infinite;
          user-select: none;
        }

        .notfound-orbit {
          position: absolute;
          z-index: 3;
          width: 92px;
          height: 92px;
          top: 18%;
          right: 17%;
          display: grid;
          place-items: center;
          border: 1px solid #e3dcfb;
          border-radius: 27px;
          background: rgba(255,255,255,.85);
          color: #8064e4;
          box-shadow: 0 12px 35px rgba(94, 70, 170, .12);
          transform: rotate(12deg);
          animation: nf-float 5s ease-in-out infinite;
        }

        .notfound-orbit svg {
          width: 37px;
          height: 37px;
        }

        .notfound-dot {
          position: absolute;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #a68bf2;
          top: 25%;
          left: 16%;
          box-shadow: 0 0 0 9px #a68bf21b;
        }

        .notfound-dot.second {
          width: 11px;
          height: 11px;
          top: auto;
          left: auto;
          right: 13%;
          bottom: 25%;
          background: #6e94f1;
          box-shadow: 0 0 0 8px #6e94f11b;
        }

        .notfound-caption {
          position: absolute;
          z-index: 4;
          right: 12%;
          bottom: 16%;
          padding: 12px 17px;
          border: 1px solid #e8e3f7;
          border-radius: 10px;
          background: white;
          color: #7563b0;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .5px;
          box-shadow: 0 9px 24px rgba(83, 65, 145, .08);
          transform: rotate(-4deg);
        }

        

        @keyframes nf-appear {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes nf-number {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-9px); }
        }

        @keyframes nf-float {
          0%, 100% { transform: translateY(0) rotate(12deg); }
          50% { transform: translateY(-13px) rotate(17deg); }
        }

        @media (max-width: 900px) {
          .notfound-page {
            padding: 20px 20px calc(20px + var(--nf-footer-gap));
          }

          .notfound-panel {
            grid-template-columns: 1fr;
          }

          .notfound-content {
            padding: 45px 35px 20px;
            text-align: center;
          }

          .notfound-heading,
          .notfound-description {
            margin-left: auto;
            margin-right: auto;
          }

          .notfound-actions {
            justify-content: center;
          }

          .notfound-visual {
            min-height: 350px;
          }

          .notfound-number {
            font-size: clamp(170px, 35vw, 250px);
          }

          .notfound-visual::before {
            width: 330px;
            height: 330px;
          }

          .notfound-visual::after {
            width: 260px;
            height: 260px;
          }

          .notfound-orbit {
            width: 65px;
            height: 65px;
            top: 12%;
            right: 15%;
          }

          .notfound-caption {
            bottom: 10%;
          }
        }

        @media (max-width: 520px) {
          .notfound-page {
            padding: 12px 12px calc(12px + var(--nf-footer-gap));
          }

          .notfound-content {
            padding: 32px 20px 10px;
          }

          .notfound-heading {
            font-size: 38px;
            letter-spacing: -1.8px;
          }

          .notfound-description {
            font-size: 13px;
          }

          .notfound-visual {
            min-height: 290px;
          }

          .notfound-number {
            font-size: 175px;
          }

          .notfound-visual::before {
            width: 270px;
            height: 270px;
          }

          .notfound-visual::after {
            width: 215px;
            height: 215px;
          }

          .notfound-caption {
            right: 8%;
            bottom: 8%;
          }

          .notfound-footer {
            bottom: 8px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .notfound-page *,
          .notfound-page *::before,
          .notfound-page *::after {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <section className="notfound-panel">
        <div className="notfound-content">
          <h1 className="notfound-heading">
            Oops! This page is <span>out of reach.</span>
          </h1>

          <p className="notfound-description">
            The page you're looking for doesn't seem to exist.
            It may have been moved or the link might be incorrect.
            Let's get you back on track.
          </p>

          <div className="notfound-actions">
            <a href="/" className="notfound-home">
              Back to Home <span>↗</span>
            </a>

            <button
              type="button"
              className="notfound-back"
              onClick={goBack}
            >
              ← Go Back
            </button>
          </div>
        </div>

        <div className="notfound-visual" role="img" aria-label="404 page not found">
          <span className="notfound-dot" />
          <span className="notfound-dot second" />

          <div className="notfound-orbit">
            <svg viewBox="0 0 40 40" fill="none">
              <path
                d="M9 13L20 7L31 13V26L20 33L9 26V13Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M15 17L20 14L25 17V23L20 26L15 23V17Z"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          </div>

          <h2 className="notfound-number">404</h2>

          <div className="notfound-caption">
            PAGE NOT FOUND ✦
          </div>
        </div>
      </section>

    </main>
  )
}
