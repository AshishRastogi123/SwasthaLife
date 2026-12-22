import { useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "./VideoSection.css";

const videoId = "wkf-WxMZVP8";

function VideoSection() {
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <section className="video-section">
      <div className="video-section__inner">
        <h2 className="video-section__heading">Problems We Try To Solve</h2>
        <div className="ratio ratio-16x9 video-section__frame">
          {isPlaying ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
              title="SwasthaLife: Problems we try to solve"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <button
              className="video-section__poster"
              type="button"
              onClick={() => setIsPlaying(true)}
              aria-label="Load and play SwasthaLife video"
            >
              <img
                src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`}
                alt=""
                loading="lazy"
                decoding="async"
                width="480"
                height="360"
              />
              <span className="video-section__play" aria-hidden="true"><i className="bi bi-play-fill" /></span>
              <span className="video-section__load-label">Play video</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export default VideoSection;
