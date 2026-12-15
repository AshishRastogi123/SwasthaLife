const normalizeRole = (role) => String(role || "").trim().toUpperCase();

const hasRole = (user, expectedRoles) => {
  if (!user) return false;
  const allowedRoles = Array.isArray(expectedRoles) ? expectedRoles : [expectedRoles];
  const roleSet = new Set(
    [user.role || user.roles]
      .flatMap((value) =>
        Array.isArray(value) ? value : value ? [value] : []
      )
      .map(normalizeRole)
      .filter(Boolean)
  );

  return allowedRoles.some((role) => roleSet.has(normalizeRole(role)));
};

const requireAuth = (req, res, next) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ message: "Authentication required." });
  }
  return next();
};

const requireRole = (...expectedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: "Authentication required." });
  }

  if (!hasRole(req.user, expectedRoles)) {
    return res.status(403).json({ message: "You do not have permission to perform this action." });
  }

  return next();
};

module.exports = {
  normalizeRole,
  hasRole,
  requireAuth,
  requireRole,
};
