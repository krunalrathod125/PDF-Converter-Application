const { convertOfficeToPdf } = require('./libreOfficeHelper');

async function excelToPdf(params) {
  return convertOfficeToPdf({ ...params, category: 'excel' });
}

module.exports = { excelToPdf };
