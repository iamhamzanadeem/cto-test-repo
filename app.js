/**
 * Main Application Controller for Human Digital Twin 3D Generator
 */

class DigitalTwinApp {
    constructor() {
        this.canvas = null;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.humanModelGenerator = null;
        this.isInitialized = false;
        this.isGenerating = false;
        
        // UI elements
        this.ui = {};
        
        // Animation
        this.clock = new THREE.Clock();
        
        this.init();
    }

    /**
     * Initialize the application
     */
    init() {
        console.log('Initializing Digital Twin 3D Generator...');
        
        this.setupUI();
        this.setupThreeJS();
        this.setupHumanModelGenerator();
        this.setupEventListeners();
        this.startRenderLoop();
        
        this.isInitialized = true;
        console.log('Application initialized successfully');
    }

    /**
     * Set up UI elements and controls
     */
    setupUI() {
        // Get UI elements
        this.ui.canvas = document.getElementById('viewer');
        this.ui.loading = document.getElementById('loading');
        this.ui.stats = document.getElementById('stats');
        
        // Set up control input listeners
        this.setupControlListeners();
    }

    /**
     * Set up control input listeners
     */
    setupControlListeners() {
        const controls = [
            'height', 'weight', 'build', 'muscle', 'age', 'ethnicity', 
            'skinTone', 'animation', 'expression', 'background', 'lighting'
        ];
        
        controls.forEach(control => {
            const element = document.getElementById(control);
            if (element) {
                element.addEventListener('input', (e) => {
                    this.updateParameterDisplay(control, e.target.value);
                    if (control === 'height' || control === 'weight' || control === 'build' || control === 'muscle') {
                        this.debouncedRegenerate();
                    }
                });
                
                element.addEventListener('change', () => {
                    this.updateModel();
                });
            }
        });
        
        // Button listeners
        document.getElementById('generate').addEventListener('click', () => {
            this.generateModel();
        });
        
        document.getElementById('export-glb').addEventListener('click', () => {
            this.exportModel();
        });
        
        document.getElementById('reset').addEventListener('click', () => {
            this.resetToDefaults();
        });
    }

    /**
     * Update parameter display values
     */
    updateParameterDisplay(parameter, value) {
        const valueElement = document.getElementById(`${parameter}-value`);
        if (valueElement) {
            if (parameter === 'muscle' || parameter === 'lighting') {
                valueElement.textContent = parseFloat(value).toFixed(1);
            } else if (parameter === 'height' || parameter === 'weight' || parameter === 'age') {
                valueElement.textContent = value;
            }
        }
    }

    /**
     * Set up Three.js scene
     */
    setupThreeJS() {
        // Create scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xf0f0f0);
        
        // Create camera
        const aspect = window.innerWidth / window.innerHeight;
        this.camera = new THREE.PerspectiveCamera(50, aspect, 1, 1000);
        this.camera.position.set(0, 0, 300);
        
        // Create renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.ui.canvas,
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth - 300, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1;
        
        // Set up orbit controls
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.enableZoom = true;
        this.controls.enablePan = true;
        this.controls.minDistance = 100;
        this.controls.maxDistance = 500;
        this.controls.maxPolarAngle = Math.PI;
        
        // Set up lighting
        this.setupLighting();
        
        // Set up environment
        this.setupEnvironment();
        
        // Handle window resize
        window.addEventListener('resize', () => {
            this.onWindowResize();
        });
    }

    /**
     * Set up scene lighting for photorealistic rendering
     */
    setupLighting() {
        // Ambient light for base illumination
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambientLight);
        
        // Key light (main directional light)
        const keyLight = new THREE.DirectionalLight(0xffffff, 0.8);
        keyLight.position.set(100, 100, 50);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 500;
        keyLight.shadow.camera.left = -200;
        keyLight.shadow.camera.right = 200;
        keyLight.shadow.camera.top = 200;
        keyLight.shadow.camera.bottom = -200;
        this.scene.add(keyLight);
        
        // Fill light (softer, opposite side)
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
        fillLight.position.set(-100, 50, -50);
        this.scene.add(fillLight);
        
        // Rim light (back lighting for edge definition)
        const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
        rimLight.position.set(0, 100, -100);
        this.scene.add(rimLight);
        
        // Point lights for additional illumination
        const pointLight1 = new THREE.PointLight(0xffffff, 0.3, 300);
        pointLight1.position.set(100, 0, 100);
        this.scene.add(pointLight1);
        
        const pointLight2 = new THREE.PointLight(0xffffff, 0.2, 200);
        pointLight2.position.set(-100, -50, 50);
        this.scene.add(pointLight2);
    }

    /**
     * Set up environment (room, studio, etc.)
     */
    setupEnvironment() {
        // Create ground plane
        const groundGeometry = new THREE.PlaneGeometry(500, 500);
        const groundMaterial = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            roughness: 0.8,
            metalness: 0.0
        });
        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -100;
        ground.receiveShadow = true;
        this.scene.add(ground);
        
        // Add room walls (simple box interior)
        const roomGeometry = new THREE.BoxGeometry(400, 200, 400);
        const roomMaterial = new THREE.MeshStandardMaterial({
            color: 0xf5f5f5,
            roughness: 0.9,
            metalness: 0.0,
            side: THREE.BackSide
        });
        const room = new THREE.Mesh(roomGeometry, roomMaterial);
        room.position.y = 0;
        this.scene.add(room);
    }

    /**
     * Set up human model generator
     */
    setupHumanModelGenerator() {
        this.humanModelGenerator = new HumanModelGenerator();
        
        // Connect to scene
        this.humanModelGenerator.scene = this.scene;
        this.humanModelGenerator.camera = this.camera;
        this.humanModelGenerator.renderer = this.renderer;
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Animation type change
        document.getElementById('animation').addEventListener('change', (e) => {
            this.humanModelGenerator.animation = e.target.value;
            this.humanModelGenerator.applyAnimation(e.target.value);
        });
        
        // Expression change
        document.getElementById('expression').addEventListener('change', (e) => {
            this.humanModelGenerator.expression = e.target.value;
            this.updateModel();
        });
        
        // Background change
        document.getElementById('background').addEventListener('change', (e) => {
            this.updateBackground(e.target.value);
        });
        
        // Lighting change
        document.getElementById('lighting').addEventListener('input', (e) => {
            this.updateLighting(parseFloat(e.target.value));
        });
    }

    /**
     * Debounced regeneration to avoid too many updates
     */
    debouncedRegenerate = (() => {
        let timeout;
        return () => {
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                this.updateModel();
            }, 500);
        };
    })();

    /**
     * Get current model parameters from UI
     */
    getCurrentParameters() {
        return {
            height: parseInt(document.getElementById('height').value),
            weight: parseInt(document.getElementById('weight').value),
            buildType: document.getElementById('build').value,
            muscleDefinition: parseFloat(document.getElementById('muscle').value),
            age: parseInt(document.getElementById('age').value),
            ethnicity: document.getElementById('ethnicity').value,
            skinTone: document.getElementById('skinTone').value,
            animation: document.getElementById('animation').value,
            expression: document.getElementById('expression').value,
            background: document.getElementById('background').value,
            lightingIntensity: parseFloat(document.getElementById('lighting').value)
        };
    }

    /**
     * Generate new model
     */
    async generateModel() {
        if (this.isGenerating) return;
        
        this.isGenerating = true;
        this.showLoading(true);
        
        try {
            // Get parameters
            const parameters = this.getCurrentParameters();
            
            // Update generator
            this.humanModelGenerator.updateParameters(parameters);
            
            // Remove existing model
            if (this.humanModelGenerator.humanMesh) {
                this.scene.remove(this.humanModelGenerator.humanMesh);
            }
            
            // Generate new model
            const model = this.humanModelGenerator.generateModel();
            if (model) {
                this.scene.add(model);
                this.updateStats();
                
                // Apply animation
                this.humanModelGenerator.applyAnimation(parameters.animation);
            }
            
            console.log('Model generated successfully');
            
        } catch (error) {
            console.error('Error generating model:', error);
        } finally {
            this.isGenerating = false;
            this.showLoading(false);
        }
    }

    /**
     * Update existing model
     */
    updateModel() {
        if (this.isGenerating) return;
        
        this.generateModel();
    }

    /**
     * Export model as GLB
     */
    exportModel() {
        if (!this.humanModelGenerator || !this.humanModelGenerator.humanMesh) {
            alert('Please generate a model first');
            return;
        }
        
        try {
            this.humanModelGenerator.exportAsGLB();
        } catch (error) {
            console.error('Error exporting model:', error);
            alert('Error exporting model. Please try again.');
        }
    }

    /**
     * Reset to default parameters
     */
    resetToDefaults() {
        // Set default values
        const defaults = {
            height: 180,
            weight: 75,
            build: 'athletic',
            muscle: 0.7,
            age: 25,
            ethnicity: 'asian',
            skinTone: 'medium',
            animation: 'walking',
            expression: 'neutral',
            background: 'room',
            lighting: 0.8
        };
        
        // Update UI
        Object.keys(defaults).forEach(key => {
            const element = document.getElementById(key);
            if (element) {
                element.value = defaults[key];
                this.updateParameterDisplay(key, defaults[key]);
            }
        });
        
        // Regenerate model
        this.generateModel();
    }

    /**
     * Show/hide loading indicator
     */
    showLoading(show) {
        if (this.ui.loading) {
            this.ui.loading.classList.toggle('hidden', !show);
        }
    }

    /**
     * Update background based on selection
     */
    updateBackground(type) {
        const backgrounds = {
            'studio': 0x888888,
            'room': 0xf5f5f5,
            'outdoor': 0x87ceeb,
            'transparent': null
        };
        
        const color = backgrounds[type];
        if (color !== null) {
            this.scene.background = new THREE.Color(color);
        } else {
            this.scene.background = null;
            this.renderer.setClearColor(0x000000, 0);
        }
    }

    /**
     * Update lighting intensity
     */
    updateLighting(intensity) {
        this.scene.traverse((object) => {
            if (object.isLight) {
                object.intensity *= intensity;
            }
        });
    }

    /**
     * Update model statistics
     */
    updateStats() {
        if (this.humanModelGenerator && this.ui.stats) {
            const stats = this.humanModelGenerator.getStats();
            this.ui.stats.textContent = 
                `Vertices: ${stats.vertices.toLocaleString()} | ` +
                `Faces: ${stats.faces.toLocaleString()} | ` +
                `Bones: ${stats.bones}`;
        }
    }

    /**
     * Handle window resize
     */
    onWindowResize() {
        const containerWidth = window.innerWidth - 300;
        const containerHeight = window.innerHeight;
        
        this.camera.aspect = containerWidth / containerHeight;
        this.camera.updateProjectionMatrix();
        
        this.renderer.setSize(containerWidth, containerHeight);
    }

    /**
     * Start render loop
     */
    startRenderLoop() {
        const animate = () => {
            requestAnimationFrame(animate);
            
            const deltaTime = this.clock.getDelta();
            
            // Update controls
            if (this.controls) {
                this.controls.update();
            }
            
            // Update animation mixer
            if (this.humanModelGenerator && this.humanModelGenerator.animationMixer) {
                this.humanModelGenerator.animationMixer.update(deltaTime);
            }
            
            // Render scene
            this.renderer.render(this.scene, this.camera);
        };
        
        animate();
    }

    /**
     * Clean up resources
     */
    dispose() {
        if (this.renderer) {
            this.renderer.dispose();
        }
        
        if (this.humanModelGenerator) {
            // Clean up Three.js objects
            this.scene.traverse((object) => {
                if (object.geometry) {
                    object.geometry.dispose();
                }
                if (object.material) {
                    if (object.material.map) object.material.map.dispose();
                    object.material.dispose();
                }
            });
        }
    }
}

// Initialize app when page loads
window.addEventListener('load', () => {
    window.digitalTwinApp = new DigitalTwinApp();
});

// Handle page unload
window.addEventListener('beforeunload', () => {
    if (window.digitalTwinApp) {
        window.digitalTwinApp.dispose();
    }
});