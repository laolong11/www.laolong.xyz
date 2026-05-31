const confettiShower = [];
const numConfettis = 50;
const container = document.getElementById("xuna");
const colors = [
  "#f2abe7",
  "#9fa3ec",
  "#86d2e1",
  "#fec31e"
];

class Confetti {
  constructor() {
    this.w = Math.floor(Math.random() * 10 + 5);
    this.h = this.w * 1;
    this.x = Math.floor(Math.random() * 100);
    this.y = Math.floor(Math.random() * 100);
    this.c = colors[Math.floor(Math.random() * colors.length)];
  }

  create() {
    const newConfetti = '<div class="confetti" style="bottom:' + this.y + '%; left:' + this.x +
      '%;width:' + this.w + 'px; height:' + this.h + 'px;">' +
      '<div class="rotate"><div class="askew" style="background-color:' + this.c +
      '"></div></div></div>';
    container.innerHTML += newConfetti;
  }
}

function animateConfetti() {
  for (let i = 1; i <= numConfettis; i++) {
    const confetti = new Confetti();
    confetti.create();
  }
  const confettis = document.querySelectorAll(".confetti");
  for (let i = 0; i < confettis.length; i++) {
    const opacity = Math.random() + 0.1;
    const animated = confettis[i].animate(
      [
        { transform: "translate3d(0,0,0)", opacity: opacity },
        { transform: "translate3d(20vw,100vh,0)", opacity: 1 }
      ],
      {
        duration: Math.random() * 3000 + 3000,
        iterations: Infinity,
        delay: -(Math.random() * 5000)
      }
    );

    confettiShower.push(animated);
  }
}

if (container) {
  animateConfetti();
}
