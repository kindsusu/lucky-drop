# Lucky Drop Classic

[원본 화면 기반 추첨기 열기](https://kindsusu.github.io/lucky-drop/classic/)

[LazyGyu의 원본 코드](https://github.com/lazygyu/roulette/tree/1cab6dd8434566505f158d04f27893494a5ea6c1)에서 분리한 광고 없는 버전입니다. [기존 Lucky Drop](https://kindsusu.github.io/lucky-drop/)과 별도로 실행됩니다.

- 원본의 기본 맵 4개, 카메라, Box2D 물리 계산, 순위, 스킬, 녹화, 다국어와 화면 구성을 유지합니다.
- 광고와 분석 코드, 상점, 외부 이미지 및 원본 도메인 전용 공유 맵 연결은 제외했습니다. 이름과 설정은 현재 브라우저에 로컬 저장됩니다.
- 구슬의 스킬 대기시간 원호를 제거하고 당첨 순위의 원형 테두리를 구슬 안쪽에 맞췄습니다. 이름은 구슬 아래 가운데에 표시됩니다. 처음 열 때 고화질이 선택됩니다.
- 사용자 지정 아이콘을 사용하며 HTML 한 파일에 코드와 WebAssembly를 포함합니다. 원본의 명칭 사용 지침에 따라 별도 이름을 사용합니다.

저장소 루트에서 `yarn install --frozen-lockfile` 후 `node classic/build.cjs`로 다시 빌드합니다. [MIT](../LICENSE) 및 [box2d-wasm](../LICENSE.box2d-wasm.txt) 고지는 index.html에도 포함합니다.
