import "bootstrap/dist/css/bootstrap.min.css";
import "./VideoSection.css";
import healthVideoGif from "./Images/health-video.gif";

function VideoSection() {
  return (
    <section className="video-section">
      <div className="video-section__inner">
        <h2 className="video-section__heading">Problems We Try To Solve</h2>
        <div className="video-section__gif">
          <img src={healthVideoGif} alt="SwasthaLife healthcare illustration" loading="lazy" />
          <a
            href="https://www.youtube.com/@SwasthaLifeIndia"
            target="_blank"
            rel="noopener noreferrer"
            className="video-section__channel-link"
          >
            Open YouTube channel
          </a>
        </div>
      </div>
    </section>
  );
}

export default VideoSection;
