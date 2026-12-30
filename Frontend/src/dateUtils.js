// dateUtils.js
// Luôn dùng ngày theo GIỜ ĐỊA PHƯƠNG của người dùng.
// Không dùng new Date().toISOString() vì nó trả về ngày UTC
// (ở Việt Nam UTC+7, trước 7h sáng sẽ bị lùi về hôm qua).

const pad = (value) => String(value).padStart(2, '0')

/** 'YYYY-MM-DD' theo giờ địa phương */
export const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** 'YYYY-MM' theo giờ địa phương */
export const localMonthKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
