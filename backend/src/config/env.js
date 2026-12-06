/** Variáveis de ambiente centralizadas. */
require('dotenv').config();

const env = {
  PORT: process.env.PORT || 3000,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/neurafield',
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES: process.env.JWT_EXPIRES || '7d',
  CORS_ORIGIN: (process.env.CORS_ORIGIN || '*').split(',').map((s) => s.trim()),
  NODE_ENV: process.env.NODE_ENV || 'development',
};

if (!env.JWT_SECRET) {
  if (env.NODE_ENV === 'production') throw new Error('JWT_SECRET é obrigatório em produção.');
  env.JWT_SECRET = 'neurafield_dev_secret';
  console.warn('⚠️  JWT_SECRET não definido — usando segredo de desenvolvimento.');
}

module.exports = env;
