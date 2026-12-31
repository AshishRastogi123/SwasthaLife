import "bootstrap/dist/css/bootstrap.min.css";
import "./VideoSection.css";

function VideoSection() {
  return (
    <section className="video-section">
      <div className="video-section__inner">
        <h2 className="video-section__heading">Problems We Try To Solve</h2>
        <div className="ratio ratio-16x9 video-section__frame">
          <iframe
            src="https://www.youtube.com/embed/2JVcZwhnUXc?si=ahPp-UxIHq3I_pAz"
            title="SwasthaLife: Problems we try to solve"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      </div>
    </section>
  );
}

export default VideoSection;
