import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import { apiRequest } from "../api";

export default function DoctorHealthLibraryReviews() {
  const [articles, setArticles] = useState([]);
  const [comments, setComments] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/api/library/reviews/pending");
      setArticles(result.data || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadReviews(); }, [loadReviews]);

  const review = async (article, action) => {
    setSavingId(article._id);
    setError("");
    setNotice("");
    try {
      const path = action === "approve"
        ? `/api/library/${article._id}/approve`
        : `/api/library/${article._id}/request-changes`;
      await apiRequest(path, {
        method: "PATCH",
        ...(action === "request-changes" ? { body: JSON.stringify({ comments: comments[article._id] || "" }) } : {}),
      });
      setNotice(action === "approve" ? "Article clinically approved; it is now awaiting admin publication." : "Requested corrections recorded.");
      await loadReviews();
    } catch (reviewError) {
      setError(reviewError.message);
    } finally {
      setSavingId("");
    }
  };

  return (
    <>
      <Navbar />
      <main className="container py-5 mt-5">
        <div className="mb-4">
          <Link to="/doctor-dashboard" className="text-decoration-none">← Doctor dashboard</Link>
          <h1 className="text-primary mt-2 mb-1">Health Library clinical reviews</h1>
          <p className="text-muted mb-0">Review the bilingual article and its references before approving.</p>
        </div>
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {loading ? <p role="status">Loading articles for review…</p> : articles.length === 0 ? (
          <div className="alert alert-light border">No Health Library articles are awaiting clinical review.</div>
        ) : (
          <div className="d-grid gap-3">
            {articles.map((article) => (
              <article className="card shadow-sm" key={article._id}>
                <div className="card-body">
                  <span className="badge text-bg-light border">{article.category}</span>
                  <div className="row g-3 mt-1">
                    <div className="col-md-6">
                      <h2 className="h5">{article.title?.en}</h2>
                      <p>{article.summary?.en}</p>
                    </div>
                    <div className="col-md-6" lang="hi">
                      <h2 className="h5">{article.title?.hi}</h2>
                      <p>{article.summary?.hi}</p>
                    </div>
                  </div>
                  {(article.contentSections || []).map((section) => (
                    <section className="border-top pt-3 mt-2" key={section.id}>
                      <h3 className="h6">{section.title?.en}</h3><p>{section.body?.en}</p>
                      <h4 className="h6" lang="hi">{section.title?.hi}</h4><p lang="hi">{section.body?.hi}</p>
                    </section>
                  ))}
                  <h3 className="h6 mt-3">References</h3>
                  {article.references?.length ? <ul>{article.references.map((reference) => <li key={reference.url}><a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.title}</a></li>)}</ul> : <p>No references supplied.</p>}
                  <label className="form-label mt-2" htmlFor={`review-comments-${article._id}`}>Correction comments (required only when requesting changes)</label>
                  <textarea id={`review-comments-${article._id}`} className="form-control mb-3" maxLength={5000} rows="3" value={comments[article._id] || ""} onChange={(event) => setComments((current) => ({ ...current, [article._id]: event.target.value }))} />
                  <div className="d-flex flex-wrap gap-2">
                    <button className="btn btn-success" disabled={savingId === article._id} onClick={() => review(article, "approve")}>
                      {savingId === article._id ? "Saving…" : "Approve clinical review"}
                    </button>
                    <button className="btn btn-outline-danger" disabled={savingId === article._id || !comments[article._id]?.trim()} onClick={() => review(article, "request-changes")}>
                      Request changes
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
