# How to Run Trim Video

## 1. Install Dependencies

1. Extract the project files.
2. Open the project folder in VS Code.
3. Open a new terminal in VS Code.
4. Run the following command to install the dependencies:

```bash
npm install
```

## 2. Start the Application

Once the installation is complete, run:

```bash
npm run dev
```

Open your browser and navigate to:

http://localhost:8080

## 3. Start Docker

To test saving trimmed videos to a project, make sure Docker Desktop is running.

Open another terminal in the folder containing the Docker Compose file and run:

```bash
docker compose up -d --build
```

## 4. Test Trim Video

Once the application is running, you can:

1. Upload a video.
2. Adjust the start and end handles to select the desired segment.
3. Preview the selected portion.
4. Trim the video.
5. Download the trimmed video or save it to a project.

**Note:** Docker Desktop must be running to test saving trimmed videos to a project.


# Changes

The files we change for implement de Trim Video was:

- /apiGateway/routes/projects.js
- /frontend/app/dashboard/[pid]/page.tsx
- /frontend/app/trim-video
- /frontend/components/project-page/project-video-list.tsx
- /frontend/components/toolbar/toolbar.tsx
- /frontend/components/video-tools/
- /frontend/lib/project.ts
- /frontend/bun.lockb
- /frontend/package.json
- /imageStorageService/utils/stages.js
- /nginx/nginx.conf
- /projects/models/project.js
- /projects/routes/projects.js
- /projects/Dockerfile