(() => {
  'use strict';
  document.body.insertAdjacentHTML('afterbegin', `<svg class="school-mark-filters" width="0" height="0"
      aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="school-mark-white-outline" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius=".7" result="outline"/>
        <feFlood flood-color="#fff" flood-opacity=".86" result="white"/>
        <feComposite in="white" in2="outline" operator="in" result="border"/>
        <feMerge><feMergeNode in="border"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
  </svg>`);
})();
