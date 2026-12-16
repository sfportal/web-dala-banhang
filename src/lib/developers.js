// Tài liệu công khai cho nhà phát triển (docs/developers.md). {{BASE}} được thay bằng tên miền đang phục vụ.
import DOC from '../../docs/developers.md?raw';

export const developersMd = (origin) => DOC.replaceAll('{{BASE}}', origin.replace(/\/$/, ''));
