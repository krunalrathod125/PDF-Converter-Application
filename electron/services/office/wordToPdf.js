const { convertOfficeToPdf } = require('./libreOfficeHelper');

async function wordToPdf(params) {
  return convertOfficeToPdf({ ...params, category: 'word' });
}

module.exports = { wordToPdf };
