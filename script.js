let renderer, camera, finalQuad;
let bufferA, bufferB, bufferC, bufferD, imageBuffer;
let mousePosition = new THREE.Vector4();
let isMouseDown = false;
let frame = 0;

// FPS tracking
let fps = 0;
let lastTime = performance.now();
let fpsDisplay = null;
let frameCount = 0;

const RESOLUTION_SCALE = 0.75;

let bufferAShader, bufferBShader, imageShader;

Promise.all([
    fetch("shaders/bufferA.glsl").then((response) => response.text()),
    fetch("shaders/bufferB.glsl").then((response) => response.text()),
    fetch("shaders/imageShader.glsl").then((response) => response.text()),
]).then(([bufferA, bufferB, final]) => {
    bufferAShader = bufferA;
    bufferBShader = bufferB;
    imageShader = final;
    init();
    animate();
}).catch((error) => {
    console.error("Failed to load shaders:", error);
});

function init() {
    // FPS display
    fpsDisplay = document.createElement('div');
    fpsDisplay.style.position = 'fixed';
    fpsDisplay.style.top = '50px';
    fpsDisplay.style.right = '10px';
    fpsDisplay.style.color = 'white';
    fpsDisplay.style.fontFamily = 'monospace';
    fpsDisplay.style.fontSize = '12px';
    fpsDisplay.style.backgroundColor = 'rgba(0,0,0,0.7)';
    fpsDisplay.style.padding = '5px 10px';
    fpsDisplay.style.borderRadius = '3px';
    fpsDisplay.style.zIndex = '1000';
    fpsDisplay.textContent = 'FPS: --';
    document.body.appendChild(fpsDisplay);

    // Renderer
    renderer = new THREE.WebGLRenderer({ 
        antialias: false,
        powerPreference: "high-performance"
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    document.body.appendChild(renderer.domElement);

    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const size = new THREE.Vector2(
        Math.round(window.innerWidth * RESOLUTION_SCALE),
        Math.round(window.innerHeight * RESOLUTION_SCALE),
    );

    // Create buffers with proper isolation
    bufferA = createDoubleBuffer(size, bufferAShader);
    bufferB = createDoubleBuffer(size, bufferBShader);
    bufferC = createDoubleBuffer(size, bufferBShader);
    bufferD = createDoubleBuffer(size, bufferBShader);
    imageBuffer = createBuffer(size, imageShader);

    // Final display
    const finalScene = new THREE.Scene();
    const finalMaterial = new THREE.ShaderMaterial({
        uniforms: {
            tDiffuse: { value: null },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform sampler2D tDiffuse;
            varying vec2 vUv;
            void main() {
                gl_FragColor = texture2D(tDiffuse, vUv);
            }
        `,
    });
    finalQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), finalMaterial);
    finalScene.add(finalQuad);

    // Events
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mousedown", () => {
        isMouseDown = true;
        mousePosition.setZ(1);
    });
    window.addEventListener("mouseup", () => {
        isMouseDown = false;
        mousePosition.setZ(0);
    });
    window.addEventListener("resize", onWindowResize);
}

function createDoubleBuffer(size, fragmentShader) {
    const read = createBuffer(size, fragmentShader);
    const write = createBuffer(size, fragmentShader);
    
    return {
        read,
        write,
        swap() {
            // Create new textures to avoid feedback loops
            const temp = this.read;
            this.read = this.write;
            this.write = temp;
        },
    };
}

function createBuffer(size, fragmentShader) {
    const scene = new THREE.Scene();
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.FloatType,
    });
    
    const material = new THREE.ShaderMaterial({
        uniforms: {
            iChannel0: { value: null },
            iChannel1: { value: null },
            iChannel2: { value: null },
            iResolution: { value: size },
            iMouse: { value: mousePosition },
            iTime: { value: 0 },
            iFrame: { value: 0 },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = vec4(position, 1.0);
            }
        `,
        fragmentShader: fragmentShader,
    });
    
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(mesh);
    return { scene, target, material };
}

function onMouseMove(event) {
    mousePosition.setX(event.clientX * RESOLUTION_SCALE);
    mousePosition.setY((window.innerHeight - event.clientY) * RESOLUTION_SCALE);
}

function onWindowResize() {
    const width = Math.round(window.innerWidth * RESOLUTION_SCALE);
    const height = Math.round(window.innerHeight * RESOLUTION_SCALE);
    const size = new THREE.Vector2(width, height);

    renderer.setSize(window.innerWidth, window.innerHeight);

    [bufferA, bufferB, bufferC, bufferD].forEach(buffer => {
        buffer.read.target.setSize(width, height);
        buffer.write.target.setSize(width, height);
        buffer.read.material.uniforms.iResolution.value.copy(size);
        buffer.write.material.uniforms.iResolution.value.copy(size);
    });

    imageBuffer.target.setSize(width, height);
    imageBuffer.material.uniforms.iResolution.value.copy(size);
}

function animate() {
    requestAnimationFrame(animate);

    // FPS calculation
    const currentTime = performance.now();
    const deltaTime = currentTime - lastTime;
    lastTime = currentTime;
    
    frameCount++;
    if (frameCount % 30 === 0) {
        fps = Math.round(1000 / deltaTime);
        fpsDisplay.textContent = `FPS: ${fps}`;
        fpsDisplay.style.color = fps < 30 ? '#ff4444' : fps < 50 ? '#ffaa00' : '#44ff44';
    }

    const time = currentTime * 0.001;
    frame++;

    // FIXED: Proper render pipeline without feedback loops
    // Use only .read textures as inputs, write to .write textures
    
    // 1. Render Buffer A (reads from A.read and B.read)
    bufferA.write.material.uniforms.iChannel0.value = bufferA.read.target.texture;
    bufferA.write.material.uniforms.iChannel1.value = bufferB.read.target.texture;
    bufferA.write.material.uniforms.iTime.value = time;
    bufferA.write.material.uniforms.iFrame.value = frame;
    
    renderer.setRenderTarget(bufferA.write.target);
    renderer.clear();
    renderer.render(bufferA.write.scene, camera);

    // 2. Render Buffer B (reads from A.write and B.read)
    bufferB.write.material.uniforms.iChannel0.value = bufferA.write.target.texture; // Use A.write, not A.read
    bufferB.write.material.uniforms.iChannel1.value = bufferB.read.target.texture;
    bufferB.write.material.uniforms.iTime.value = time;
    bufferB.write.material.uniforms.iFrame.value = frame;
    
    renderer.setRenderTarget(bufferB.write.target);
    renderer.clear();
    renderer.render(bufferB.write.scene, camera);

    // 3. Render Buffer C (reads from A.write and C.read)
    bufferC.write.material.uniforms.iChannel0.value = bufferA.write.target.texture;
    bufferC.write.material.uniforms.iChannel1.value = bufferC.read.target.texture;
    bufferC.write.material.uniforms.iTime.value = time;
    bufferC.write.material.uniforms.iFrame.value = frame;
    
    renderer.setRenderTarget(bufferC.write.target);
    renderer.clear();
    renderer.render(bufferC.write.scene, camera);

    // 4. Render Buffer D (reads from A.write and D.read)
    bufferD.write.material.uniforms.iChannel0.value = bufferA.write.target.texture;
    bufferD.write.material.uniforms.iChannel1.value = bufferD.read.target.texture;
    bufferD.write.material.uniforms.iTime.value = time;
    bufferD.write.material.uniforms.iFrame.value = frame;
    
    renderer.setRenderTarget(bufferD.write.target);
    renderer.clear();
    renderer.render(bufferD.write.scene, camera);

    // 5. Render final composite (reads from A.write, B.write, C.write)
    imageBuffer.material.uniforms.iChannel0.value = bufferA.write.target.texture;
    imageBuffer.material.uniforms.iChannel1.value = bufferB.write.target.texture;
    imageBuffer.material.uniforms.iChannel2.value = bufferC.write.target.texture;
    imageBuffer.material.uniforms.iTime.value = time;
    imageBuffer.material.uniforms.iFrame.value = frame;
    
    renderer.setRenderTarget(imageBuffer.target);
    renderer.clear();
    renderer.render(imageBuffer.scene, camera);

    // 6. Render to screen
    renderer.setRenderTarget(null);
    renderer.clear();
    finalQuad.material.uniforms.tDiffuse.value = imageBuffer.target.texture;
    renderer.render(finalQuad.parent, camera);

    // 7. Swap buffers AFTER all rendering is done
    bufferA.swap();
    bufferB.swap();
    bufferC.swap();
    bufferD.swap();
}