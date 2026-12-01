import CryptoJS from "crypto-js";
import pako from "pako";
const generateString = (length: number) => {
  let result = "";
  const characters =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const charactersLength = characters.length;
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
  }
  return result;
};
const CHIPER = import.meta.env.VITE_CHIPER;
const ENCRYPTION_KEY = import.meta.env.VITE_TERIFF;
const CHIPER_IV = import.meta.env.VITE_PLAN;

export const universalBtoa = (str: string) => {
  return btoa(str);
};
export const universalAtob = (str: string) => {
  return atob(str);
};

const bufferToBase64 = (buf: Uint8Array) => {
  const binstr = Array.prototype.map
    .call(buf, function (ch) {
      return String.fromCharCode(ch);
    })
    .join("");
  return universalBtoa(binstr);
};
const base64ToBuffer = (base64: string) => {
  const binstr = universalAtob(base64);
  const buf = new Uint8Array(binstr.length);
  Array.prototype.forEach.call(binstr, function (ch, i) {
    buf[i] = ch.charCodeAt(0);
  });
  return buf;
};
const compressData = (str: any) => {
  const utf_data = new TextEncoder().encode(str);
  const compressed_data = pako.gzip(utf_data);
  const compressed_datass = bufferToBase64(compressed_data);
  return generateString(16).trim() + compressed_datass;
};
const decompressData = (str: any) => {
  str = str.substr(16);
  const test = base64ToBuffer(str);
  const decrypted_data = pako.ungzip(test);
  const decompressed = new TextDecoder("utf-8").decode(decrypted_data);
  return decompressed;
};

function encrypt(data: any) {
  const phrase = JSON.stringify(data);
  const compressedData = compressData(phrase);
  if (CHIPER && ENCRYPTION_KEY && CHIPER_IV) {
    const encrypted = CryptoJS.AES.encrypt(
      compressedData,
      CryptoJS.enc.Utf8.parse(ENCRYPTION_KEY),
      {
        iv: CryptoJS.enc.Utf8.parse(CHIPER_IV),
      }
    ).toString();
    return encrypted;
  }
}

/**
 * decrypt
 * @param data encrypted string to decrypt
 * @returns decrypted data string
 * @description to decrypt encrypted string
 */
function decrypt(data: any) {
  try {
    if (CHIPER && ENCRYPTION_KEY && CHIPER_IV && data) {
      const decrypted = CryptoJS.AES.decrypt(
        data,
        CryptoJS.enc.Utf8.parse(ENCRYPTION_KEY),
        {
          iv: CryptoJS.enc.Utf8.parse(CHIPER_IV),
        }
      );
      const deCpmoressed = decompressData(
        decrypted.toString(CryptoJS.enc.Utf8)
      );
      if (deCpmoressed === "") {
        return null;
      }
      return deCpmoressed;
    } else {
      throw new Error("Decompress error: Invalid request");
    }
  } catch (error) {
    throw new Error("Encryption error: Invalid request");
  }
}
const uuidv4 = () => {
  let d = new Date().getTime(); //Timestamp
  let d2 =
    (typeof performance !== "undefined" &&
      performance.now &&
      performance.now() * 1000) ||
    0; //Time in microseconds since page-load or 0 if unsupported
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    let r = Math.random() * 16; //random number between 0 and 16
    if (d > 0) {
      //Use timestamp until depleted
      r = (d + r) % 16 | 0;
      d = Math.floor(d / 16);
    } else {
      //Use microseconds since page-load if supported
      r = (d2 + r) % 16 | 0;
      d2 = Math.floor(d2 / 16);
    }
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
};

/**
 * dynamicEncrypt
 * @param data data to encrypt
 * @param ENCRYPTION_KEY encryption key
 * @returns encrypted string
 */
function dynamicEncrypt(data: any, ENCRYPTION_KEY: any) {
  const phrase = JSON.stringify(data);
  const compressedData = compressData(phrase);
  if (CHIPER && ENCRYPTION_KEY && CHIPER_IV && data) {
    const encrypted = CryptoJS.AES.encrypt(
      compressedData,
      CryptoJS.enc.Utf8.parse(ENCRYPTION_KEY),
      {
        iv: CryptoJS.enc.Utf8.parse(CHIPER_IV),
      }
    ).toString();

    return encrypted;
  }
}

/**
 * dynamicDecrypt
 * @param data encrypted string
 * @param ENCRYPTION_KEY encryption key
 * @returns decrypted data
 */
function dynamicDecrypt(data: any, ENCRYPTION_KEY: any) {
  try {
    if (CHIPER && ENCRYPTION_KEY && CHIPER_IV) {
      const decrypted = CryptoJS.AES.decrypt(
        data,
        CryptoJS.enc.Utf8.parse(ENCRYPTION_KEY),
        {
          iv: CryptoJS.enc.Utf8.parse(CHIPER_IV),
        }
      );
      const deCpmoressed = decompressData(
        decrypted.toString(CryptoJS.enc.Utf8)
      );
      if (deCpmoressed === "") {
        return null;
      }
      return deCpmoressed;
    } else {
      throw new Error("Decompress error: Invalid request");
    }
  } catch (error) {
    throw new Error("Encryption error: Invalid request");
  }
}

const getHash = (data: any) => {
  const hash = CryptoJS.SHA256(data);
  return hash.toString(CryptoJS.enc.Base64);
};

export {
  compressData,
  decompressData,
  encrypt,
  decrypt,
  uuidv4,
  base64ToBuffer,
  dynamicEncrypt,
  dynamicDecrypt,
  getHash,
};
