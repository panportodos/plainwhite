import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // 앱은 https://www.plainwhite.co.kr/solution/ 에 배포 (루트는 랜딩페이지)
  // 도메인을 바꾸거나 github.io 주소로 되돌리면 이 값도 함께 바꿔야 함
  base: '/solution/',
  plugins: [react()],
  build: {
    rolldownOptions: {
      // meal/ 은 로그인 없이 쓰는 식단 사진 체험 화면 (QR 주소: www.plainwhite.co.kr/meal/, deploy.yml에서 복사)
      // inbody/ 는 데스크 직원이 인바디 종이를 찍어 올리는 화면 (www.plainwhite.co.kr/inbody/)
      input: ['index.html', 'meal/index.html', 'inbody/index.html'],
    },
  },
})
