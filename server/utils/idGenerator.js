export const ID_16_REGEX = /^\d{16}$/;

const NICKNAME_FALLBACK_PREFIX = "用户";
const NICKNAME_LENGTH = 8;
const NICKNAME_CHARSET = "甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥春夏秋冬风云星海山川木火土金水日月ABCDXYZ0123456789";

function randomDigits(length) {
  let value = "";
  for (let i = 0; i < length; i += 1) {
    value += String(Math.floor(Math.random() * 10));
  }
  return value;
}

function randomFromCharset(length, charset = NICKNAME_CHARSET) {
  let value = "";
  for (let i = 0; i < length; i += 1) {
    value += charset[Math.floor(Math.random() * charset.length)];
  }
  return value;
}

export function buildStructured16DigitId(date = new Date()) {
  const year = String(date.getFullYear()).slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${randomDigits(10)}${month}${day}`;
}

async function checkValueExists(pool, tableName, columnName, value) {
  const [rows] = await pool.query(
    `SELECT 1 AS hit FROM ${tableName} WHERE ${columnName} = ? LIMIT 1`,
    [value]
  );
  return Boolean(rows[0]);
}

export async function generateUniqueStructuredId(pool, tableName, columnName = "id", usedSet = null) {
  for (let i = 0; i < 200; i += 1) {
    const nextId = buildStructured16DigitId();
    if (usedSet && usedSet.has(nextId)) {
      continue;
    }
    const exists = await checkValueExists(pool, tableName, columnName, nextId);
    if (!exists) {
      if (usedSet) {
        usedSet.add(nextId);
      }
      return nextId;
    }
  }
  throw new Error(`无法生成唯一ID: ${tableName}.${columnName}`);
}

export async function generateUniqueUserId(pool, usedSet = null) {
  return generateUniqueStructuredId(pool, "users", "id", usedSet);
}

export async function generateUniqueThreadId(pool, usedSet = null) {
  return generateUniqueStructuredId(pool, "threads", "id", usedSet);
}

export async function generateUniqueDefaultNickname(pool, usedSet = null) {
  for (let i = 0; i < 200; i += 1) {
    const nickname = `${NICKNAME_FALLBACK_PREFIX}${randomFromCharset(NICKNAME_LENGTH)}`;
    if (usedSet && usedSet.has(nickname)) {
      continue;
    }
    const exists = await checkValueExists(pool, "users", "nickname", nickname);
    if (!exists) {
      if (usedSet) {
        usedSet.add(nickname);
      }
      return nickname;
    }
  }
  throw new Error("无法生成唯一默认昵称");
}
