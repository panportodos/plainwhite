// 로그인한 한의원의 기록만 암호화해서 읽고 쓰는 저장소
//
// localStorage와 사용법(getItem, setItem, removeItem, clear)이 같습니다.
// 환자 정보를 다루는 파일은 localStorage를 직접 쓰지 말고 아래처럼 가져다 쓰세요.
//   import { secureStorage as localStorage } from './secureStorage';

import { decryptText, encryptText, getSession } from './auth';

const PREFIX = 'dambaek_secure:';

// 같은 값을 매번 다시 풀지 않도록 마지막 결과를 기억
const cache = new Map<string, { data: string; text: string }>();

function requireSession() {
  const session = getSession();
  if (!session) throw new Error('로그인이 필요합니다.');
  return session;
}

const clinicPrefix = (id: string) => `${PREFIX}${id}:`;

export const secureStorage = {
  getItem(name: string): string | null {
    const { account, key } = requireSession();
    const fullName = clinicPrefix(account.id) + name;
    const data = localStorage.getItem(fullName);
    if (data === null) return null;
    const cached = cache.get(fullName);
    if (cached?.data === data) return cached.text;
    const text = decryptText(key, data, fullName);
    cache.set(fullName, { data, text });
    return text;
  },

  setItem(name: string, text: string): void {
    const { account, key } = requireSession();
    const fullName = clinicPrefix(account.id) + name;
    const data = encryptText(key, text, fullName);
    localStorage.setItem(fullName, data); // 저장 공간이 부족하면 여기서 오류가 남
    cache.set(fullName, { data, text });
  },

  removeItem(name: string): void {
    const { account } = requireSession();
    localStorage.removeItem(clinicPrefix(account.id) + name);
  },

  // 로그인한 한의원의 기록만 지움 (계정과 다른 한의원의 기록은 그대로)
  clear(): void {
    const prefix = clinicPrefix(requireSession().account.id);
    Object.keys(localStorage)
      .filter((name) => name.startsWith(prefix))
      .forEach((name) => localStorage.removeItem(name));
  },
};
