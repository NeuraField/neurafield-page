const jwt = require('jsonwebtoken');
const env = require('../config/env');

exports.gerar = (userId) => jwt.sign({ id: userId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES });
exports.verificar = (token) => jwt.verify(token, env.JWT_SECRET);
