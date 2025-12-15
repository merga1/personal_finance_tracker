function errorHandler(err, req, res, next) {
	// simple centralized error handler
	console.error(err);
	const status = err.status || 500;
	res.status(status).json({ error: err.message || 'Server error' });
}

module.exports = errorHandler;
