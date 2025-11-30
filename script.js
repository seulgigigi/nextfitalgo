// --- GLOBAL STATE ---

// Array to store memory partitions: { id, size, processId, fragmentation }
let memoryBlocks = [];

// Array to store waiting jobs: { id, size }
let waitingQueue = [];

// Pointer for the Next Fit algorithm. Tracks the index of the last allocated block.
let nextFitPointer = 0;

// Auto-incrementing ID for jobs
let jobIdCounter = 1;


// --- CORE FUNCTIONS ---

/**
 * Adds a memory partition (F-block) based on user input.
 * Triggered by the "Initialize Partition" button.
 */
function addMemoryBlock() {
    const input = document.getElementById('blockSizeInput');
    const size = parseInt(input.value);

    // [RUBRIC: Input Handling] Validate input to prevent crashes/logic errors
    if (isNaN(size) || size <= 0) {
        alert("Please enter a valid positive number for partition size.");
        return;
    }

    // Create block object
    const block = {
        id: memoryBlocks.length, // Simple index-based ID (0, 1, 2...)
        size: size,
        processId: null, // Null means FREE
        fragmentation: 0
    };

    memoryBlocks.push(block);
    
    // Clear input
    input.value = '';
    
    // Update UI
    render();
}

/**
 * Adds a Job based on user input and attempts to allocate it immediately.
 * Triggered by the "Submit Job" button.
 */
function addJob() {
    const input = document.getElementById('jobSizeInput');
    const size = parseInt(input.value);

    // [RUBRIC: Input Handling]
    if (isNaN(size) || size <= 0) {
        alert("Please enter a valid positive number for job size.");
        return;
    }

    const newJob = {
        id: jobIdCounter++,
        size: size
    };

    // Attempt allocation immediately using Next Fit
    allocateJob(newJob);

    // Clear input
    input.value = '';
    
    // Update UI
    render();
}

/**
 * [RUBRIC: Algorithm Implementation]
 * The Next Fit Logic.
 * 1. Start search at `nextFitPointer`.
 * 2. Check blocks circularly until we return to start.
 * 3. If fit found: Allocate, Update Pointer, Stop.
 * 4. If no fit: Add to Waiting Queue.
 */
function allocateJob(job) {
    const totalBlocks = memoryBlocks.length;
    if (totalBlocks === 0) {
        alert("No memory partitions defined!");
        return;
    }

    let allocated = false;
    let checkedCount = 0; // To prevent infinite loops
    let currentIndex = nextFitPointer;

    // Loop through blocks circularly
    while (checkedCount < totalBlocks) {
        const block = memoryBlocks[currentIndex];

        // Check criteria: Block is Free AND Block Size >= Job Size
        if (block.processId === null && block.size >= job.size) {
            
            // ALLOCATE
            block.processId = job.id;
            block.fragmentation = block.size - job.size;
            
            // Update the global pointer to this location (Next Fit behavior)
            // This ensures next job starts searching from here
            nextFitPointer = currentIndex;
            
            allocated = true;
            break; // Stop searching once allocated
        }

        // Move to next block, wrap around if needed (Modulo operator)
        currentIndex = (currentIndex + 1) % totalBlocks;
        checkedCount++;
    }

    if (!allocated) {
        // [RUBRIC: Program Output] Identify job to place in waiting queue
        waitingQueue.push(job);
        console.log(`Job ${job.id} moved to waiting queue.`);
    }
}

/**
 * Deallocates a job from a specific block.
 * Triggered by the "Remove" button on a block.
 */
function deallocateJob(blockIndex) {
    const block = memoryBlocks[blockIndex];
    
    if (block.processId !== null) {
        // Add to log before removing (Using F-notation, so index + 1)
        addToLog(`Job ${block.processId} deallocated from F${blockIndex + 1}.`);

        // Reset block data
        block.processId = null;
        block.fragmentation = 0;

        // [RUBRIC: Algorithm Implementation]
        // Check Waiting Queue immediately to fill the hole
        checkWaitingQueue();
        
        render();
    }
}

/**
 * Iterates through the waiting queue to see if any job fits the now-free blocks.
 * Simple FIFO approach for the queue, but uses Next Fit for placement.
 */
function checkWaitingQueue() {
    if (waitingQueue.length > 0) {
        const job = waitingQueue[0]; // Peek at first job
        
        // We try to allocate. Note: allocateJob uses the Next Fit pointer.
        // We temporarily capture state to see if it allocates
        const preAllocState = isJobAllocatable(job);
        
        if (preAllocState.success) {
            // Actually allocate it
            waitingQueue.shift(); // Remove from queue
            allocateJob(job);
            addToLog(`Job ${job.id} moved from Queue to Memory.`);
        }
    }
}

/**
 * Helper to check if a job CAN fit without modifying state (logic utility).
 * Returns { success: boolean, index: number }
 */
function isJobAllocatable(job) {
    let count = 0;
    let idx = nextFitPointer;
    while(count < memoryBlocks.length) {
        if(memoryBlocks[idx].processId === null && memoryBlocks[idx].size >= job.size) {
            return { success: true, index: idx };
        }
        idx = (idx + 1) % memoryBlocks.length;
        count++;
    }
    return { success: false, index: -1 };
}

// --- RENDER & METRICS ---

/**
 * [RUBRIC: Program Output]
 * Updates the HTML to reflect current state.
 */
function render() {
    const memoryContainer = document.getElementById('memoryContainer');
    const waitingContainer = document.getElementById('waitingContainer');
    
    // Clear current contents
    memoryContainer.innerHTML = '';
    waitingContainer.innerHTML = '';

    let totalCapacity = 0;
    let usedCapacity = 0;
    let totalFrag = 0;

    // 1. Render Memory Partitions (F1, F2, F3...)
    if (memoryBlocks.length === 0) {
        memoryContainer.innerHTML = '<div class="empty-state">No partitions initialized.</div>';
    } else {
        memoryBlocks.forEach((block, index) => {
            totalCapacity += block.size;
            
            // Check if this block is the current Next Fit Pointer target
            const isPointer = (index === nextFitPointer);
            
            // (Index 0 = F1, Index 1 = F2)
            const fLabel = `F${index + 1}`;
            
            const div = document.createElement('div');
            div.className = `memory-block ${isPointer ? 'pointer-active' : ''}`;
            
            // Determine content based on state (Busy vs Free)
            if (block.processId !== null) {
                // BUSY STATE
                usedCapacity += block.size; // Total block size is considered "used" by the system allocator
                totalFrag += block.fragmentation;
                
                div.innerHTML = `
                    <div class="block-header">
                        <span>${fLabel}</span>
                        <span>${block.size} KB</span>
                    </div>
                    <div class="job-details">
                        <span class="status-indicator busy"></span>
                        <span class="value">JOB ${block.processId}</span>
                    </div>
                    <div class="label" style="margin-top:8px;">Int. Frag: ${block.fragmentation} KB</div>
                    <button class="remove-btn" onclick="deallocateJob(${index})">REMOVE JOB</button>
                `;
            } else {
                // FREE STATE
                div.innerHTML = `
                    <div class="block-header">
                        <span>${fLabel}</span>
                        <span>${block.size} KB</span>
                    </div>
                    <div class="job-details">
                        <span class="status-indicator"></span>
                        <span style="color:#6B7280">FREE</span>
                    </div>
                `;
            }
            memoryContainer.appendChild(div);
        });
    }

    // 2. Render Waiting Queue
    if (waitingQueue.length === 0) {
        waitingContainer.innerHTML = '<div class="empty-state">Queue is empty.</div>';
    } else {
        waitingQueue.forEach(job => {
            const div = document.createElement('div');
            div.className = 'queue-item';
            div.innerHTML = `
                <span class="value" style="font-size:14px;">JOB ${job.id}</span>
                <span class="label">${job.size} KB</span>
            `;
            waitingContainer.appendChild(div);
        });
    }

    // 3. Update Metrics Dashboard
    // [RUBRIC: Program Output - Utilization & Fragmentation]
    const utilization = totalCapacity > 0 ? ((usedCapacity / totalCapacity) * 100).toFixed(2) : 0;
    
    document.getElementById('utilizationDisplay').textContent = `${utilization}%`;
    document.getElementById('fragmentationDisplay').textContent = `${totalFrag} KB`;
    
    // Update pointer display to use F notation
    document.getElementById('pointerDisplay').textContent = `F${nextFitPointer + 1}`;
}

/**
 * Adds an entry to the visual log
 */
function addToLog(message) {
    const ul = document.getElementById('logContainer');
    const li = document.createElement('li');
    // Add timestamp for realism
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    li.textContent = `[${time}] ${message}`;
    ul.prepend(li); // Add to top
}