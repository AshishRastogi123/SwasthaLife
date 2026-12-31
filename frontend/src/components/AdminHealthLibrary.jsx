import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import { apiRequest } from "../api";

const statusLabels = {
  draft: "Draft",
  in_review: "Awaiting doctor review",
  revision_requested: "Changes requested",
  approved: "Clinically approved",
  published: "Published",
  archived: "Archived",
};

export default function AdminHealthLibrary() {
  const [articles, setArticles] = useState([]);
  const [status, setStatus] = useState("all");
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadArticles = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20", status });
      const result = await apiRequest(`/api/library/admin?${params}`);
      setArticles(result.data || []);
      setPagination(result.pagination || { page, pages: 1, total: 0 });
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { loadArticles(1); }, [loadArticles]);

  const performAction = async (article, action) => {
    const messages = {
      submit: "Send this draft to verified doctors for clinical review?",
      publish: "Publish this clinically approved article for the public?",
      archive: "Archive this published article?",
    };
    if (!window.confirm(messages[action])) return;
    setSavingId(article._id);
    setError("");
    setNotice("");
    try {
      const paths = {
        submit: `/api/library/${article._id}/submit-review`,
        publish: `/api/library/${article._id}/publish`,
        archive: `/api/library/${article._id}/archive`,
      };
      await apiRequest(paths[action], { method: "PATCH" });
      setNotice(action === "submit" ? "Article sent for clinical review." : action === "publish" ? "Article published." : "Article archived.");
      await loadArticles(pagination.page);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setSavingId("");
    }
  };

  const beginEdit = (article) => {
    setEditingId(article._id);
    setEditForm({
      title: { en: article.title?.en || "", hi: article.title?.hi || "" },
      summary: { en: article.summary?.en || "", hi: article.summary?.hi || "" },
      contentSections: (article.contentSections || []).map((section) => ({
        ...section,
        title: { en: section.title?.en || "", hi: section.title?.hi || "" },
        body: { en: section.body?.en || "", hi: section.body?.hi || "" },
      })),
    });
  };

  const saveArticle = async (event, article) => {
    event.preventDefault();
    setSavingId(article._id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/library/${article._id}`, {
        method: "PUT",
        body: JSON.stringify(editForm),
      });
      setEditingId("");
      setEditForm(null);
      setNotice("Article content saved. If it was already approved or published, it has been returned to clinical review.");
      await loadArticles(pagination.page);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSavingId("");
    }
  };

  return (
    <>
      <Navbar />
      <main className="container py-5 mt-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <Link to="/admin" className="text-decoration-none">← Admin dashboard</Link>
            <h1 className="text-primary mt-2 mb-1">Health Library publishing</h1>
            <p className="text-muted mb-0">Review seeded drafts, request clinical review, then publish approved articles.</p>
          </div>
          <button type="button" className="btn btn-outline-primary" onClick={() => loadArticles(pagination.page)} disabled={loading}>
            Refresh
          </button>
        </div>

        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        <div className="row g-2 align-items-end mb-3">
          <div className="col-sm-6 col-md-4">
            <label htmlFor="library-admin-status" className="form-label">Publication status</label>
            <select id="library-admin-status" className="form-select" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">All articles</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="col-sm-6 col-md-3"><span className="text-muted">{pagination.total} article records</span></div>
        </div>

        {loading ? <p role="status">Loading Health Library articles…</p> : articles.length === 0 ? (
          <div className="alert alert-light border">No articles match this status.</div>
        ) : (
          <div className="d-grid gap-3">
            {articles.map((article) => (
              <article className="card shadow-sm" key={article._id}>
                <div className="card-body">
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                    <div>
                      <span className="badge text-bg-secondary me-2">{statusLabels[article.publicationStatus] || article.publicationStatus}</span>
                      <span className="badge text-bg-light border">{article.category}</span>
                      <h2 className="h5 mt-2 mb-1">{article.title?.en || "(English title missing)"}</h2>
                      <p className="mb-1" lang="hi">{article.title?.hi || "(Hindi title missing)"}</p>
                      <small className="text-muted">/{article.slug} · Updated {new Date(article.updatedAt).toLocaleString()}</small>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      {article.publicationStatus !== "archived" && (
                        <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => editingId === article._id ? (setEditingId(""), setEditForm(null)) : beginEdit(article)}>
                          {editingId === article._id ? "Cancel edit" : "Edit bilingual content"}
                        </button>
                      )}
                      {["draft", "revision_requested"].includes(article.publicationStatus) && (
                        <button className="btn btn-sm btn-outline-primary" disabled={savingId === article._id} onClick={() => performAction(article, "submit")}>
                          {savingId === article._id ? "Saving…" : article.publicationStatus === "draft" ? "Submit for doctor review" : "Resubmit for doctor review"}
                        </button>
                      )}
                      {article.publicationStatus === "approved" && (
                        <button className="btn btn-sm btn-success" disabled={savingId === article._id} onClick={() => performAction(article, "publish")}>
                          {savingId === article._id ? "Publishing…" : "Approve & publish"}
                        </button>
                      )}
                      {article.publicationStatus === "published" && (
                        <button className="btn btn-sm btn-outline-danger" disabled={savingId === article._id} onClick={() => performAction(article, "archive")}>
                          Archive
                        </button>
                      )}
                    </div>
                  </div>

                  {article.publicationStatus === "in_review" && <p className="small text-warning-emphasis mt-2 mb-0">A verified doctor must approve this article before publishing is enabled.</p>}
                  {article.publicationStatus === "revision_requested" && <p className="small text-warning-emphasis mt-2 mb-0">Review the doctor's requested corrections below, edit the article, then resubmit it.</p>}
                  {article.publicationStatus === "approved" && article.reviewedBy && (
                    <p className="small text-success mt-2 mb-0">Clinically approved by {article.reviewedBy.name || "verified doctor"} on {article.reviewedAt ? new Date(article.reviewedAt).toLocaleDateString() : "date unavailable"}.</p>
                  )}

                  <details className="mt-3">
                    <summary className="fw-semibold">Preview bilingual content and references</summary>
                    <div className="row g-3 mt-1">
                      <div className="col-md-6"><h3 className="h6">English summary</h3><p>{article.summary?.en || "Missing"}</p></div>
                      <div className="col-md-6" lang="hi"><h3 className="h6">हिंदी सारांश</h3><p>{article.summary?.hi || "उपलब्ध नहीं"}</p></div>
                    </div>
                    {(article.contentSections || []).map((section) => (
                      <section className="border-top pt-3 mt-3" key={section.id}>
                        <h3 className="h6">{section.title?.en || section.id}</h3>
                        <p>{section.body?.en || "Missing English section content."}</p>
                        <h4 className="h6" lang="hi">{section.title?.hi || section.id}</h4>
                        <p lang="hi">{section.body?.hi || "हिंदी सामग्री उपलब्ध नहीं है।"}</p>
                      </section>
                    ))}
                    <h3 className="h6 mt-3">References</h3>
                    {article.references?.length ? (
                      <ul>{article.references.map((reference) => <li key={reference.url}><a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.title}</a></li>)}</ul>
                    ) : <p className="text-muted">No references added.</p>}
                    {article.revisionRequest?.comments && <div className="alert alert-warning mb-0"><strong>Requested changes:</strong> {article.revisionRequest.comments}</div>}
                  </details>
                  {editingId === article._id && editForm && (
                    <form className="border-top mt-3 pt-3" onSubmit={(event) => saveArticle(event, article)}>
                      <h3 className="h6">Edit bilingual article content</h3>
                      <div className="row g-3">
                        <div className="col-md-6"><label className="form-label" htmlFor={`title-en-${article._id}`}>English title</label><input id={`title-en-${article._id}`} className="form-control" required maxLength={180} value={editForm.title.en} onChange={(event) => setEditForm((current) => ({ ...current, title: { ...current.title, en: event.target.value } }))} /></div>
                        <div className="col-md-6" lang="hi"><label className="form-label" htmlFor={`title-hi-${article._id}`}>हिंदी शीर्षक</label><input id={`title-hi-${article._id}`} className="form-control" required maxLength={180} value={editForm.title.hi} onChange={(event) => setEditForm((current) => ({ ...current, title: { ...current.title, hi: event.target.value } }))} /></div>
                        <div className="col-md-6"><label className="form-label" htmlFor={`summary-en-${article._id}`}>English summary</label><textarea id={`summary-en-${article._id}`} className="form-control" required maxLength={1000} rows="3" value={editForm.summary.en} onChange={(event) => setEditForm((current) => ({ ...current, summary: { ...current.summary, en: event.target.value } }))} /></div>
                        <div className="col-md-6" lang="hi"><label className="form-label" htmlFor={`summary-hi-${article._id}`}>हिंदी सारांश</label><textarea id={`summary-hi-${article._id}`} className="form-control" required maxLength={1000} rows="3" value={editForm.summary.hi} onChange={(event) => setEditForm((current) => ({ ...current, summary: { ...current.summary, hi: event.target.value } }))} /></div>
                        {editForm.contentSections.map((section, index) => (
                          <div className="col-12 border-top pt-3" key={section.id}>
                            <h4 className="h6">{section.id} section</h4>
                            <div className="row g-3">
                              <div className="col-md-6"><label className="form-label" htmlFor={`${section.id}-title-en-${article._id}`}>Section title (English)</label><input id={`${section.id}-title-en-${article._id}`} className="form-control" value={section.title.en} onChange={(event) => setEditForm((current) => ({ ...current, contentSections: current.contentSections.map((item, itemIndex) => itemIndex === index ? { ...item, title: { ...item.title, en: event.target.value } } : item) }))} /></div>
                              <div className="col-md-6" lang="hi"><label className="form-label" htmlFor={`${section.id}-title-hi-${article._id}`}>अनुभाग शीर्षक</label><input id={`${section.id}-title-hi-${article._id}`} className="form-control" value={section.title.hi} onChange={(event) => setEditForm((current) => ({ ...current, contentSections: current.contentSections.map((item, itemIndex) => itemIndex === index ? { ...item, title: { ...item.title, hi: event.target.value } } : item) }))} /></div>
                              <div className="col-md-6"><label className="form-label" htmlFor={`${section.id}-body-en-${article._id}`}>Section content (English)</label><textarea id={`${section.id}-body-en-${article._id}`} className="form-control" rows="4" value={section.body.en} onChange={(event) => setEditForm((current) => ({ ...current, contentSections: current.contentSections.map((item, itemIndex) => itemIndex === index ? { ...item, body: { ...item.body, en: event.target.value } } : item) }))} /></div>
                              <div className="col-md-6" lang="hi"><label className="form-label" htmlFor={`${section.id}-body-hi-${article._id}`}>अनुभाग सामग्री</label><textarea id={`${section.id}-body-hi-${article._id}`} className="form-control" rows="4" value={section.body.hi} onChange={(event) => setEditForm((current) => ({ ...current, contentSections: current.contentSections.map((item, itemIndex) => itemIndex === index ? { ...item, body: { ...item.body, hi: event.target.value } } : item) }))} /></div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <button className="btn btn-primary mt-3" type="submit" disabled={savingId === article._id}>{savingId === article._id ? "Saving…" : "Save article"}</button>
                    </form>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {pagination.pages > 1 && (
          <nav className="d-flex justify-content-between align-items-center mt-3" aria-label="Article review pages">
            <button type="button" className="btn btn-outline-primary" disabled={pagination.page <= 1} onClick={() => loadArticles(pagination.page - 1)}>Previous</button>
            <span>Page {pagination.page} of {pagination.pages}</span>
            <button type="button" className="btn btn-outline-primary" disabled={pagination.page >= pagination.pages} onClick={() => loadArticles(pagination.page + 1)}>Next</button>
          </nav>
        )}
      </main>
    </>
  );
}
