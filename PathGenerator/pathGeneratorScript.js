    const hiddenInput = document.querySelector('.hidden-file-input');
    const pathCodeOutput = document.getElementById('GeneratedCode');
    const canvas = document.getElementById("field");
    const ctx = canvas.getContext("2d");

    // Images
    const fieldImg = new Image();
    fieldImg.src = "field.png"; 
    const robotImg = new Image();
    robotImg.src = "robot.png"; 

    // --- Field Constants ---
    const FIELD_SIZE_INCHES = 144;
    const SCALE = canvas.width / FIELD_SIZE_INCHES;
    const ROBOT_SIZE_INCHES = 18;
    const ROBOT_SIZE_PX = ROBOT_SIZE_INCHES * SCALE;

    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = canvas.width;
    offscreenCanvas.height = canvas.height;
    const offCtx = offscreenCanvas.getContext('2d');

    let currentPath = [];
    let animationFrameId = null;

    // --- File Upload ---
    function UploadJSON() { hiddenInput.click(); }

    hiddenInput.addEventListener('change', function () {
      const file = hiddenInput.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async function (e) {
        try {
          const jsonContent = JSON.parse(e.target.result);
          // Generate Java code
          const code = PathCode(jsonContent);
          pathCodeOutput.textContent = code;

          // Visualize path
          await waitForImages();
          const path = extractPathFromJson(jsonContent);
          if (path.length > 0) animatePath(path, 10);
        } catch (error) {
          displayJSON.textContent = 'Invalid JSON file.';
          pathCodeOutput.textContent = '';
        }
      };
      reader.readAsText(file);
    });

    // --- Java Code Generator ---
    function PathCode(json) {
      let poseCode = '';
      let pathChainDeclarations = '';
      let buildPathsCode = 'public void buildPaths() {\n\n';
      let poseIndex = 0;
      const poseNames = [];

      json.forEach((entry) => {
        entry.poseSequence.forEach((pose) => {
          const poseName = `pose${poseIndex}`;
          poseNames.push(poseName);
          poseCode += `private final Pose ${poseName} = new Pose(${pose.x}, ${pose.y}, Math.toRadians(${pose.heading}));\n`;
          poseIndex++;
        });
      });

      for (let i = 0; i < poseNames.length - 1; i++) {
        const poseA = poseNames[i];
        const poseB = poseNames[i + 1];
        const pathName = `path${i}`;
        pathChainDeclarations += `private final Path ${pathName};\n`;

        buildPathsCode += `    Path ${pathName} = follower.pathBuilder()\n`;
        buildPathsCode += `        .addPath(new BezierLine(new Point(${poseA}), new Point(${poseB})))\n`;
        buildPathsCode += `        .setLinearHeadingInterpolation(${poseA}.getHeading(), ${poseB}.getHeading())\n`;
        buildPathsCode += `        .build();\n\n`;
      }

      buildPathsCode += '}';
      return poseCode + '\n' + pathChainDeclarations + '\n' + buildPathsCode;
    }

    function copyText() {
      const text = pathCodeOutput.innerText;
      navigator.clipboard.writeText(text)
        .then(() => alert("Copied to clipboard!"))
        .catch(err => alert("Failed to copy text: " + err));
    }

    // --- Visualization Helpers ---
    function inchesToPixels(x_in, y_in) {
      return { x: canvas.width / 2 + x_in * SCALE, y: canvas.height / 2 - y_in * SCALE };
    }

    function radiansToDegrees(rad) { return rad * (180 / Math.PI); }

    function extractPathFromJson(pathsData) {
      const path = [];
      for (const segment of pathsData) {
        if (segment.poseSequence && segment.poseSequence.length > 0) {
          for (const pose of segment.poseSequence) {
            path.push({ x: pose.x, y: pose.y, heading: radiansToDegrees(pose.heading) });
          }
        }
      }
      return path;
    }

    function draw(robotPos) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(offscreenCanvas, 0, 0);
      const pixelPos = inchesToPixels(robotPos.x, robotPos.y);
      ctx.save();
      ctx.translate(pixelPos.x, pixelPos.y);
      ctx.rotate((-robotPos.heading * Math.PI) / 180);
      ctx.drawImage(robotImg, -ROBOT_SIZE_PX / 2, -ROBOT_SIZE_PX / 2, ROBOT_SIZE_PX, ROBOT_SIZE_PX);
      ctx.restore();
    }

    function animatePath(path, speedInchesPerSecond) {
      cancelAnimationFrame(animationFrameId);
      currentPath = path;

      let currentIndex = 0;
      let robotPos = { ...path[0] };
      let lastTimestamp;
      let totalDistance = 0;
      let traveledDistance = 0;

      // Precompute path length
      for (let i = 0; i < path.length - 1; i++) {
        const dx = path[i+1].x - path[i].x;
        const dy = path[i+1].y - path[i].y;
        totalDistance += Math.hypot(dx, dy);
      }

      function step(timestamp) {
        if (!lastTimestamp) lastTimestamp = timestamp;
        const delta = (timestamp - lastTimestamp) / 1000;
        lastTimestamp = timestamp;

        if (currentIndex < path.length - 1) {
          const target = path[currentIndex + 1];
          const dx = target.x - robotPos.x;
          const dy = target.y - robotPos.y;
          const dist = Math.hypot(dx, dy);

          const speedThisFrame = speedInchesPerSecond * delta;
          if (dist < speedThisFrame) {
            robotPos = { ...target };
            currentIndex++;
            traveledDistance += dist;
          } else {
            robotPos.x += (dx / dist) * speedThisFrame;
            robotPos.y += (dy / dist) * speedThisFrame;
            traveledDistance += speedThisFrame;
          }
        }

        // Update progress bar
        const percent = Math.min(100, (traveledDistance / totalDistance) * 100);
        document.getElementById("progressBar").value = percent;

        draw(robotPos);
        if (currentIndex < path.length - 1) {
          animationFrameId = requestAnimationFrame(step);
        }
      }

      animationFrameId = requestAnimationFrame(step);

    }

    document.getElementById("replayBtn").addEventListener("click", () => {
      if (currentPath.length > 0) {
        animatePath(currentPath, 10);
      }
    });

    function cacheFieldImage() {
      if (fieldImg.complete && fieldImg.naturalWidth !== 0) {
        offCtx.drawImage(fieldImg, 0, 0, canvas.width, canvas.height);
      } else {
        fieldImg.onload = () => {
          offCtx.drawImage(fieldImg, 0, 0, canvas.width, canvas.height);
        };
      }
    }
    cacheFieldImage();

    function waitForImages() {
      return Promise.all([
        fieldImg.complete && fieldImg.naturalWidth !== 0 ? Promise.resolve() : new Promise(r => fieldImg.onload = r),
        robotImg.complete && robotImg.naturalWidth !== 0 ? Promise.resolve() : new Promise(r => robotImg.onload = r)
      ]);
    }