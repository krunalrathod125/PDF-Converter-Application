const { convertOfficeToPdf } = require('./libreOfficeHelper');

async function pptToPdf(params) {
  return convertOfficeToPdf({ ...params, category: 'powerpoint' });
}

module.exports = { pptToPdf };
