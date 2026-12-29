// 서버(Supabase) 연결. 주소와 공개용 키는 .env 파일에 있음

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// 메일의 링크로 들어왔는지 확인 (연결을 만들면 주소에서 지워지므로 먼저 읽어 둠)
const linkInfo = new URLSearchParams(window.location.hash.slice(1));
export const openedFromResetLink = linkInfo.get('type') === 'recovery' && linkInfo.has('access_token');
export const openedFromBadLink = linkInfo.has('error_code');

// 아직 서버를 만들지 않았으면 null (예시 한의원만 쓸 수 있음)
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          // 공용 PC를 생각해 로그인 상태를 이 탭에만 보관 (탭을 닫으면 로그아웃)
          storage: window.sessionStorage,
          // 비밀번호 재설정 메일의 링크를 다른 탭이나 기기에서 열어도 되도록
          flowType: 'implicit',
        },
      })
    : null;

// 예시 계정용 연결. 둘러보는 브라우저마다 서버에 익명 계정이 하나씩 생겨서, 서로의 기록은 보이지 않음.
// 만든 QR을 계속 쓸 수 있도록 탭을 닫아도 익명 계정을 기억함
export const demoSupabase =
  url && key
    ? createClient(url, key, {
        auth: { storage: window.localStorage, storageKey: 'dambaek_demo_auth', detectSessionInUrl: false },
      })
    : null;
