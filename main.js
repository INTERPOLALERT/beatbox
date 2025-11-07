// BeatBox Pro - Main JavaScript Module
// Shared functionality across all pages

class BeatBoxPro {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.isRecording = false;
        this.mediaStream = null;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.activeEffects = new Set();
        this.beatDNAProfile = null;
        
        this.init();
    }
    
    init() {
        this.setupAudioContext();
        this.setupNavigation();
        this.setupGlobalAnimations();
        this.setupBeatDNA();
        this.loadUserProfile();
    }
    
    // Audio Context Setup
    setupAudioContext() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
        } catch (error) {
            console.warn('Audio context not supported:', error);
        }
    }
    
    // Microphone Access and Recording
    async startRecording() {
        if (!this.audioContext) {
            this.setupAudioContext();
        }
        
        try {
            this.mediaStream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                    sampleRate: 44100
                } 
            });
            
            // Connect to analyser for visualization
            const source = this.audioContext.createMediaStreamSource(this.mediaStream);
            source.connect(this.analyser);
            
            // Apply active effects
            this.applyEffects(source);
            
            // Start media recorder
            this.mediaRecorder = new MediaRecorder(this.mediaStream);
            this.recordedChunks = [];
            
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordedChunks.push(event.data);
                }
            };
            
            this.mediaRecorder.onstop = () => {
                this.processRecording();
            };
            
            this.mediaRecorder.start();
            this.isRecording = true;
            
            return true;
        } catch (error) {
            console.error('Error starting recording:', error);
            return false;
        }
    }
    
    stopRecording() {
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            this.mediaRecorder.stop();
        }
        
        if (this.mediaStream) {
            this.mediaStream.getTracks().forEach(track => track.stop());
        }
        
        this.isRecording = false;
    }
    
    processRecording() {
        const blob = new Blob(this.recordedChunks, { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        
        // Create download link
        const a = document.createElement('a');
        a.href = url;
        a.download = `beatbox-recording-${Date.now()}.wav`;
        a.click();
        
        URL.revokeObjectURL(url);
        
        // Show success message
        this.showNotification('Recording saved successfully!', 'success');
    }
    
    // Audio Effects Processing
    applyEffects(source) {
        let currentNode = source;
        
        // Create effect chain based on active effects
        this.activeEffects.forEach(effectName => {
            const effect = this.createEffect(effectName);
            if (effect) {
                currentNode.connect(effect);
                currentNode = effect;
            }
        });
        
        // Connect to destination
        currentNode.connect(this.audioContext.destination);
    }
    
    createEffect(effectName) {
        switch (effectName) {
            case 'reverb':
                return this.createReverb();
            case 'delay':
                return this.createDelay();
            case 'robot':
                return this.createRobotVoice();
            case 'bassBoost':
                return this.createBassBoost();
            case 'vocoder':
                return this.createVocoder();
            case 'autoTune':
                return this.createAutoTune();
            default:
                return null;
        }
    }
    
    createReverb() {
        const convolver = this.audioContext.createConvolver();
        // Create impulse response for reverb
        const length = this.audioContext.sampleRate * 2;
        const impulse = this.audioContext.createBuffer(2, length, this.audioContext.sampleRate);
        
        for (let channel = 0; channel < 2; channel++) {
            const channelData = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
            }
        }
        
        convolver.buffer = impulse;
        return convolver;
    }
    
    createDelay() {
        const delay = this.audioContext.createDelay(1.0);
        const feedback = this.audioContext.createGain();
        const dry = this.audioContext.createGain();
        const wet = this.audioContext.createGain();
        const output = this.audioContext.createGain();
        
        delay.delayTime.value = 0.3;
        feedback.gain.value = 0.3;
        wet.gain.value = 0.5;
        dry.gain.value = 1.0;
        
        // Create delay chain
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(wet);
        
        // Create output mixer
        const input = this.audioContext.createGain();
        input.connect(dry);
        input.connect(delay);
        
        dry.connect(output);
        wet.connect(output);
        
        return { input, output };
    }
    
    createRobotVoice() {
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        const filter = this.audioContext.createBiquadFilter();
        
        oscillator.type = 'square';
        oscillator.frequency.value = 100;
        gainNode.gain.value = 0.3;
        filter.type = 'lowpass';
        filter.frequency.value = 2000;
        
        oscillator.connect(gainNode);
        gainNode.connect(filter);
        
        oscillator.start();
        
        return filter;
    }
    
    createBassBoost() {
        const lowShelf = this.audioContext.createBiquadFilter();
        lowShelf.type = 'lowshelf';
        lowShelf.frequency.value = 200;
        lowShelf.gain.value = 15;
        
        const peaking = this.audioContext.createBiquadFilter();
        peaking.type = 'peaking';
        peaking.frequency.value = 100;
        peaking.Q.value = 1;
        peaking.gain.value = 10;
        
        lowShelf.connect(peaking);
        return { input: lowShelf, output: peaking };
    }
    
    createVocoder() {
        // Simplified vocoder implementation
        const carrier = this.audioContext.createOscillator();
        const modulator = this.audioContext.createGain();
        const output = this.audioContext.createGain();
        
        carrier.type = 'sawtooth';
        carrier.frequency.value = 200;
        carrier.connect(modulator.gain);
        modulator.connect(output);
        
        carrier.start();
        
        return { input: modulator, output };
    }
    
    createAutoTune() {
        // Simplified auto-tune implementation
        const shaper = this.audioContext.createWaveShaper();
        const curve = new Float32Array(65536);
        
        for (let i = 0; i < 65536; i++) {
            const x = (i - 32768) / 32768;
            curve[i] = Math.sin(x * Math.PI * 0.5) * 0.8;
        }
        
        shaper.curve = curve;
        shaper.oversample = '4x';
        
        return shaper;
    }
    
    // BeatDNA™ System
    setupBeatDNA() {
        this.beatDNAProfile = this.loadBeatDNAProfile();
        if (!this.beatDNAProfile) {
            this.createInitialProfile();
        }
    }
    
    createInitialProfile() {
        // Create initial BeatDNA™ profile based on user characteristics
        this.beatDNAProfile = {
            id: this.generateUUID(),
            created: Date.now(),
            vocalRange: { min: 80, max: 2000 },
            preferredTempo: 120,
            style: 'hip-hop',
            complexity: 'intermediate',
            patterns: this.generateInitialPatterns(),
            achievements: [],
            sessions: 0
        };
        
        this.saveBeatDNAProfile();
    }
    
    generateInitialPatterns() {
        // Generate 20+ initial patterns based on style preference
        const patterns = [];
        const basePatterns = [
            'B-K-S-H', 'B-K-S-S', 'B-S-K-H', 'K-S-B-H',
            'B-B-K-S', 'K-K-B-S', 'S-S-B-K', 'H-H-B-K',
            'B-K-B-S', 'K-S-K-B', 'S-B-S-K', 'H-B-H-K'
        ];
        
        for (let i = 0; i < 25; i++) {
            patterns.push({
                id: i,
                pattern: basePatterns[i % basePatterns.length],
                difficulty: Math.floor(Math.random() * 3) + 1,
                tempo: 120 + Math.random() * 40,
                style: this.beatDNAProfile?.style || 'hip-hop'
            });
        }
        
        return patterns;
    }
    
    generateDailyChallenge() {
        if (!this.beatDNAProfile) return null;
        
        const patterns = this.beatDNAProfile.patterns;
        const randomPattern = patterns[Math.floor(Math.random() * patterns.length)];
        
        return {
            id: this.generateUUID(),
            date: new Date().toDateString(),
            pattern: randomPattern,
            targetScore: Math.floor(Math.random() * 50) + 50,
            completed: false,
            reward: Math.floor(Math.random() * 100) + 50
        };
    }
    
    // Navigation System
    setupNavigation() {
        // Add page transition animations
        document.querySelectorAll('a[href$=".html"]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                this.navigateToPage(link.href);
            });
        });
    }
    
    navigateToPage(url) {
        // Add loading state
        document.body.style.opacity = '0.8';
        document.body.style.pointerEvents = 'none';
        
        // Animate transition
        anime({
            targets: 'body',
            opacity: [1, 0],
            duration: 300,
            easing: 'easeInQuart',
            complete: () => {
                window.location.href = url;
            }
        });
    }
    
    // Global Animations
    setupGlobalAnimations() {
        // Scroll reveal animations
        this.setupScrollReveal();
        
        // Hover animations for interactive elements
        this.setupHoverAnimations();
        
        // Loading animations
        this.setupLoadingAnimations();
    }
    
    setupScrollReveal() {
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };
        
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    
                    // Animate element
                    anime({
                        targets: entry.target,
                        opacity: [0, 1],
                        translateY: [30, 0],
                        duration: 600,
                        easing: 'easeOutQuart'
                    });
                }
            });
        }, observerOptions);
        
        // Observe elements with scroll-reveal class
        document.querySelectorAll('.scroll-reveal').forEach(el => {
            observer.observe(el);
        });
    }
    
    setupHoverAnimations() {
        // Card hover effects
        document.querySelectorAll('.glass-card, .effect-card, .post-card').forEach(card => {
            card.addEventListener('mouseenter', () => {
                anime({
                    targets: card,
                    translateY: -5,
                    duration: 300,
                    easing: 'easeOutQuart'
                });
            });
            
            card.addEventListener('mouseleave', () => {
                anime({
                    targets: card,
                    translateY: 0,
                    duration: 300,
                    easing: 'easeOutQuart'
                });
            });
        });
    }
    
    setupLoadingAnimations() {
        // Add loading states to buttons
        document.querySelectorAll('button').forEach(button => {
            button.addEventListener('click', function() {
                if (!this.classList.contains('loading')) {
                    this.classList.add('loading');
                    
                    // Remove loading state after animation
                    setTimeout(() => {
                        this.classList.remove('loading');
                    }, 1000);
                }
            });
        });
    }
    
    // Utility Functions
    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }
    
    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `fixed top-4 right-4 p-4 rounded-xl z-50 ${
            type === 'success' ? 'bg-green-500' : 
            type === 'error' ? 'bg-red-500' : 'bg-blue-500'
        } text-white`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Animate notification
        anime({
            targets: notification,
            translateX: [300, 0],
            opacity: [0, 1],
            duration: 400,
            easing: 'easeOutQuart'
        });
        
        // Remove notification after 3 seconds
        setTimeout(() => {
            anime({
                targets: notification,
                translateX: [0, 300],
                opacity: [1, 0],
                duration: 400,
                easing: 'easeInQuart',
                complete: () => {
                    document.body.removeChild(notification);
                }
            });
        }, 3000);
    }
    
    // Data Persistence
    saveBeatDNAProfile() {
        if (this.beatDNAProfile) {
            localStorage.setItem('beatDNAProfile', JSON.stringify(this.beatDNAProfile));
        }
    }
    
    loadBeatDNAProfile() {
        const saved = localStorage.getItem('beatDNAProfile');
        return saved ? JSON.parse(saved) : null;
    }
    
    loadUserProfile() {
        // Load user preferences and settings
        const profile = localStorage.getItem('userProfile');
        return profile ? JSON.parse(profile) : {
            theme: 'dark',
            notifications: true,
            privacy: 'public'
        };
    }
    
    saveUserProfile(profile) {
        localStorage.setItem('userProfile', JSON.stringify(profile));
    }
    
    // Analytics and Performance
    trackEvent(eventName, properties = {}) {
        // Track user interactions for analytics
        const event = {
            name: eventName,
            properties,
            timestamp: Date.now(),
            page: window.location.pathname
        };
        
        // Store in localStorage for demo purposes
        const events = JSON.parse(localStorage.getItem('analyticsEvents') || '[]');
        events.push(event);
        localStorage.setItem('analyticsEvents', JSON.stringify(events));
    }
    
    // Battle System Integration
    async joinBattle(battleId) {
        this.trackEvent('battle_join', { battleId });
        
        // Simulate battle join
        return new Promise((resolve) => {
            setTimeout(() => {
                resolve({
                    success: true,
                    battleId,
                    position: Math.floor(Math.random() * 4) + 1
                });
            }, 1000);
        });
    }
    
    submitBattlePerformance(audioBlob, battleId) {
        this.trackEvent('battle_submit', { battleId });
        
        // Simulate performance submission
        return new Promise((resolve) => {
            setTimeout(() => {
                resolve({
                    success: true,
                    score: Math.floor(Math.random() * 100) + 50,
                    rank: Math.floor(Math.random() * 10) + 1
                });
            }, 2000);
        });
    }
    
    // Social Features
    async shareContent(content) {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'BeatBox Pro',
                    text: content.text || 'Check out this beat!',
                    url: content.url || window.location.href
                });
                this.trackEvent('share_success');
            } catch (error) {
                console.log('Share failed:', error);
            }
        } else {
            // Fallback: copy to clipboard
            navigator.clipboard.writeText(content.url || window.location.href);
            this.showNotification('Link copied to clipboard!', 'success');
        }
    }
    
    // Real-time Updates
    setupRealTimeUpdates() {
        // Simulate WebSocket connection for real-time updates
        setInterval(() => {
            this.checkForUpdates();
        }, 30000); // Check every 30 seconds
    }
    
    checkForUpdates() {
        // Simulate checking for new messages, battle invites, etc.
        const updates = Math.random() > 0.7;
        if (updates) {
            this.showNotification('You have new notifications!', 'info');
        }
    }
}

// Initialize BeatBox Pro when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.beatBoxPro = new BeatBoxPro();
    
    // Setup real-time updates
    window.beatBoxPro.setupRealTimeUpdates();
    
    // Add global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Spacebar to start/stop recording
        if (e.code === 'Space' && e.ctrlKey) {
            e.preventDefault();
            if (window.beatBoxPro.isRecording) {
                window.beatBoxPro.stopRecording();
            } else {
                window.beatBoxPro.startRecording();
            }
        }
        
        // Escape to close modals
        if (e.code === 'Escape') {
            const modals = document.querySelectorAll('.fixed.inset-0');
            modals.forEach(modal => {
                if (modal.style.display !== 'none') {
                    modal.style.display = 'none';
                }
            });
        }
    });
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BeatBoxPro;
}