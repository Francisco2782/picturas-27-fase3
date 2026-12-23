var express = require("express");
var router = express.Router();

const axios = require("axios");

const https = require("https");
const fs = require("fs");

const multer = require("multer");
const FormData = require("form-data");

const auth = require("../auth/auth");

const key = fs.readFileSync(__dirname + "/../certs/selfsigned.key");
const cert = fs.readFileSync(__dirname + "/../certs/selfsigned.crt");

const httpsAgent = new https.Agent({
  rejectUnauthorized: false, // (NOTE: this will disable client verification)
  cert: cert,
  key: key,
});

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

const projectsURL = "https://projects:9001/";

function forwardAxiosError(res, err, fallbackMsg) {
  const status = err.response?.status || 500;
  const data =
    err.response?.data ||
    (err.code === "ECONNREFUSED" ? "Projects service unavailable" : fallbackMsg);

  // reenviar versão se existir
  const v = err.response?.headers?.["x-project-version"];
  if (v) res.set("X-Project-Version", v);

  console.error("[API-GW]", status, fallbackMsg, {
    data: err.response?.data,
    message: err.message,
  });

  return res.status(status).jsonp(data);
}

// TODO Verify jwt

/*
Project structure
{
    "_id": Mongoose.type.id,
    "user_id": Mongoose.type.id,
    "name": String,
    "imgs": [Image Structure],
    "tools": [Tool Structure],
}

Image structure
{
    "_id": Mongoose.type.id,
    "og_uri": String,
    "new_uri": String
}

Tool structure
{
    "_id": Mongoose.type._id,
    "position": Number,
    "procedure": String,
    "params": Object
}

Post answer structure in case of success
{
    "acknowledged": Bool,
    "modifiedCount": Number,
    "upsertedId": null,
    "upsertedCount": Number,
    "matchedCount": Number
}
*/

/**
 * Note: auth.checkToken is a midleware used to verify JWT
 */

// listar links de um projeto (só dono) – protegido
router.get("/:user/:project/share", auth.checkToken, (req, res) => {
  axios
    .get(projectsURL + `${req.params.user}/${req.params.project}/share`, {
      httpsAgent,
      headers: { Authorization: req.headers["authorization"] },
    })
    .then((resp) => res.status(200).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

});

// criar link de partilha
router.post("/:user/:project/share", auth.checkToken, (req, res) => {
    const callerId = req.authUserId || req.params.user;
  axios
    .post(
      projectsURL + `${req.params.user}/${req.params.project}/share`,
      req.body,
      {
        httpsAgent,
        headers: { 
          Authorization: req.headers["authorization"], 
          "X-Project-Version": req.headers["x-project-version"],
          "X-Caller-Id": callerId,
        },
      },
    )

    .then((resp) => {
          if (resp.headers?.["x-project-version"]) {
            res.set("X-Project-Version", resp.headers["x-project-version"]);
          }
          return res.status(201).jsonp(resp.data);
        })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

});

// resolver link de partilha (PÚBLICO – sem auth)
// devolve { projectId, ownerId, permission }
router.get("/share/:shareId", (req, res) => {
  axios
    .get(projectsURL + `share/${req.params.shareId}`, { httpsAgent })
    .then((resp) => res.status(200).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "Error resolving share link"));
});

// obter projeto completo via shareId (PROTEGIDO – requer JWT)
router.get("/share/:shareId/project", auth.checkToken, (req, res) => {
  const callerId = req.authUserId;

  axios
    .get(projectsURL + `share/${req.params.shareId}/project`, {
      httpsAgent,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => res.status(200).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "Error getting shared project"));
});



// revogar link de partilha (dono, protegido)
router.delete("/:user/:project/share/:shareId", auth.checkToken, (req, res) => {
  const callerId = req.authUserId || req.params.user;

  axios
    .delete(
      projectsURL + `${req.params.user}/${req.params.project}/share/${req.params.shareId}`,
      {
        httpsAgent,
        headers: {
          Authorization: req.headers["authorization"],
          "X-Project-Version": req.headers["x-project-version"],
          "X-Caller-Id": callerId,
        },
      }
    )
    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.sendStatus(204);
    })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"));
});

/**
 * Get user's projects
 * @body Empty
 * @returns List of projects, each project has no information about it's images or tools
 */
router.get("/:user", auth.checkToken, function (req, res, next) {
  const callerId = req.authUserId || req.params.user;

  axios
    .get(projectsURL + `${req.params.user}`, {
      httpsAgent,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => res.status(200).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"));
});

/**
 * Get user's project
 * @body Empty
 * @returns The required project
 */
router.get("/:user/:project", auth.checkToken, function (req, res, next) {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .get(projectsURL + `${ownerId}/${req.params.project}`, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => res.status(200).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"));
});


/**
 * Get project image
 * @body Empty
 * @returns The image url
 */
router.get(
  "/:user/:project/img/:img",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    axios
      .get(projectsURL + `${ownerId}/${req.params.project}/img/${req.params.img}`, {
        httpsAgent,
        params: req.query.share ? { share: req.query.share } : undefined,
        headers: {
          Authorization: req.headers["authorization"],
          "X-Caller-Id": callerId,
        },
      })
      .then((resp) => res.status(200).send(resp.data))
      .catch((err) => forwardAxiosError(res, err, "mensagem fallback"));
  }
);

/**
 * Get project images
 * @body Empty
 * @returns The project's images
 */
router.get("/:user/:project/imgs", auth.checkToken, function (req, res, next) {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .get(projectsURL + `${ownerId}/${req.params.project}/imgs`, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => res.status(200).send(resp.data))
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"));
});


/**
 * Get project's processment result
 * @body Empty
 * @returns The required results, sent as a zip
 */
router.get(
  "/:user/:project/process",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    axios
      .get(projectsURL + `${ownerId}/${req.params.project}/process`, {
        httpsAgent,
        responseType: "arraybuffer",
        params: req.query.share ? { share: req.query.share } : undefined,
        headers: {
          Authorization: req.headers["authorization"],
          "X-Caller-Id": callerId,
        },
      })
      .then((resp) => res.status(200).send(resp.data))
      .catch((err) => forwardAxiosError(res, err, "mensagem fallback"));
  }
);

  // Cancelar processamento de um projeto
router.delete("/:user/:project/process", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;


  axios
    .delete(projectsURL + `${ownerId}/${req.params.project}/process`, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Project-Version": req.headers["x-project-version"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => {
      //  reenviar versão se vier do projects-ms
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.sendStatus(204);
    })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

});


/**
 * Get project's processment result
 * @body Empty
 * @returns The required results, sent as [{img_id, img_name, url}]
 */
router.get(
  "/:user/:project/process/url",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    axios
      .get(projectsURL + `${ownerId}/${req.params.project}/process/url`, {
        httpsAgent,
        params: req.query.share ? { share: req.query.share } : undefined,
        headers: {
          Authorization: req.headers["authorization"],
          "X-Caller-Id": callerId,
        },
      })
      .then((resp) => res.status(200).send(resp.data))
      .catch((err) => forwardAxiosError(res, err, "mensagem fallback"));
  }
);


/**
 * Create new user's project
 * @body { "name": String }
 * @returns Created project's data
 */
router.post("/:user", auth.checkToken, function (req, res, next) {
  axios
    .post(projectsURL + `${req.params.user}`, req.body, {
      httpsAgent: httpsAgent,
    })
    .then((resp) => res.status(201).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))
});

/**
 * Preview an image
 * @body Empty
 * @returns String indication preview is being processed
 */
router.post(
  "/:user/:project/preview/:img",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    const body = {
      ...req.body,
      runnerUserId: callerId,                         
    };

    axios
      .post(
        projectsURL +
          `${ownerId}/${req.params.project}/preview/${req.params.img}`,
        body,
        { 
          httpsAgent: httpsAgent,
          params: req.query.share ? { share: req.query.share } : undefined, 
        
        headers: {
          Authorization: req.headers["authorization"],
          "X-Caller-Id": callerId,
        },
      }
      )
      .then((resp) => res.status(201).jsonp(resp.data))
      .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))
  }
);

/**
 * Add image to project
 * @body Empty
 * @file Image to be added
 * @returns Post answer structure in case of success
 */
router.post(
  "/:user/:project/img",
  upload.single("image"),
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    const data = new FormData();
    data.append("image", req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });

    axios
      .post(
        projectsURL + `${ownerId}/${req.params.project}/img`,
        data,
        {
          headers: {
            ...data.getHeaders(),                     
            Authorization: req.headers["authorization"], 
            "X-Project-Version": req.headers["x-project-version"],
            "X-Caller-Id": callerId,
          },
          httpsAgent: httpsAgent,
          params: req.query.share ? { share: req.query.share } : undefined, 
          
        }
      )
      .then((resp) => {
        if (resp.headers?.["x-project-version"]) {
          res.set("X-Project-Version", resp.headers["x-project-version"]);
        }
        return res.sendStatus(204);
      })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

  }
);

// ================== UC-VID-003: extrair fotogramas ==================

function forwardVideoJob(req, res, method, path, data) {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;
  axios({
    method,
    url: projectsURL + `${ownerId}/${req.params.project}/${path}`,
    data,
    httpsAgent,
    params: req.query.share ? { share: req.query.share } : undefined,
    headers: {
      Authorization: req.headers["authorization"],
      "X-Caller-Id": callerId,
    },
  })
    .then((resp) => res.status(resp.status).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "Error in video job request"));
}

// Pedido de extração (passos 3 a 6)
router.post("/:user/:project/video/:video/extract", auth.checkToken, (req, res) =>
  forwardVideoJob(req, res, "post", `video/${req.params.video}/extract`, req.body)
);

// UC-VID-001: aplicar uma ferramenta a um intervalo do vídeo
router.post("/:user/:project/video/:video/apply", auth.checkToken, (req, res) =>
  forwardVideoJob(req, res, "post", `video/${req.params.video}/apply`, req.body)
);

// Estado dos trabalhos de vídeo do projeto (UC-VID-003 FA5, UC-VID-001 FA3)
router.get("/:user/:project/video-jobs", auth.checkToken, (req, res) =>
  forwardVideoJob(req, res, "get", "video-jobs")
);

// Cancelar uma extração (FA4)
router.post("/:user/:project/video-jobs/:job/cancel", auth.checkToken, (req, res) =>
  forwardVideoJob(req, res, "post", `video-jobs/${req.params.job}/cancel`, {})
);

/**
 * Limites de vídeo do plano do dono do projeto e espaço de vídeos disponível
 * (UC-VID-002, passo 1; REQ-VID-CARREG-003, 004, 057; RN8).
 */
router.get("/:user/:project/video/limits", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .get(projectsURL + `${ownerId}/${req.params.project}/video/limits`, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => res.status(200).jsonp(resp.data))
    .catch((err) => forwardAxiosError(res, err, "Error getting video limits"));
});

/**
 * Add video to project (UC-VID-002), em streaming.
 * Ao contrário da rota de imagens, não usa multer (sem ficheiro em memória) e
 * autentica ANTES de receber o corpo: o ficheiro só é lido depois de auth.checkToken.
 * O pedido (multipart) é reencaminhado tal como chega para o serviço projects.
 * @file Vídeo (multipart, campo "video")
 * @returns 201 com os dados do vídeo registado (contrato a definir no serviço projects)
 */
router.post(
  "/:user/:project/video",
  auth.checkToken,
  async function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    // Cliente cancelou ou ligação caiu a meio do envio (FA3, E6): aborta o pedido ao projects
    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });

    const headers = {
      "Content-Type": req.headers["content-type"],
      Authorization: req.headers["authorization"],
      "X-Project-Version": req.headers["x-project-version"],
      "X-Caller-Id": callerId,
    };
    if (req.headers["content-length"]) {
      headers["Content-Length"] = req.headers["content-length"];
    }

    try {
      const resp = await axios.post(
        projectsURL + `${ownerId}/${req.params.project}/video`,
        req, // o próprio pedido é o stream: nada fica em memória
        {
          httpsAgent,
          headers,
          params: req.query.share ? { share: req.query.share } : undefined,
          signal: controller.signal,
          maxBodyLength: Infinity,
          maxContentLength: Infinity,
          maxRedirects: 0, // com redirects, o axios faria buffering do corpo
        }
      );

      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.status(201).jsonp(resp.data);
    } catch (err) {
      if (axios.isCancel(err)) return; // o cliente já não está à espera de resposta
      return forwardAxiosError(res, err, "Error uploading video");
    }
  }
);

/**
 * Remove um vídeo do projeto (UC-VID-002).
 * @returns 204 e X-Project-Version
 */
router.delete("/:user/:project/video/:video", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .delete(projectsURL + `${ownerId}/${req.params.project}/video/${req.params.video}`, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.sendStatus(204);
    })
    .catch((err) => forwardAxiosError(res, err, "Error removing video"));
});

/**
 * Add tool to project
 * @body { "procedure": String, "params": Object }
 * @returns Post answer structure in case of success
 */
router.post("/:user/:project/tool", auth.checkToken, function (req, res, next) {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios.post(
    projectsURL + `${ownerId}/${req.params.project}/tool`,
    req.body,
    {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Project-Version": req.headers["x-project-version"],
        "X-Caller-Id": callerId,
      },
    }
  )

    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.status(201).jsonp(resp.data);
    })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))
});

/**
 * Reorder tools of a project
 * @body [{ "position": Number, "procedure": String, "params": Object }] (Position is a unique number between 0 and req.body.length - 1)
 * @returns Post answer structure in case of success
 */
router.post(
  "/:user/:project/reorder",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    axios
      .post(
        projectsURL + `${ownerId}/${req.params.project}/reorder`,
        req.body,
        { httpsAgent: httpsAgent,
          params: req.query.share ? { share: req.query.share } : undefined,
          headers: {
            Authorization: req.headers["authorization"],
            "X-Project-Version": req.headers["x-project-version"],
            "X-Caller-Id": callerId,
          },
         }
      )

      .then((resp) => {
        if (resp.headers?.["x-project-version"]) {
          res.set("X-Project-Version", resp.headers["x-project-version"]);
        }
        return res.status(201).jsonp(resp.data);
      })
      .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))
  }
);

/**
 * Generate request to process a project
 * @body Empty
 * @returns String indicating process request has been created
 */
router.post(
  "/:user/:project/process",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    const body = {
      ...req.body,
      runnerUserId: callerId,                         
    };

    axios
      .post(
        projectsURL + `${ownerId}/${req.params.project}/process`,
        body,
        { httpsAgent: httpsAgent,
          params: req.query.share ? { share: req.query.share } : undefined,

          headers: {
            Authorization: req.headers["authorization"],
            "X-Project-Version": req.headers["x-project-version"],
            "X-Caller-Id": callerId,
          },
         }
      )

      .then((resp) => {
        if (resp.headers?.["x-project-version"]) {
          res.set("X-Project-Version", resp.headers["x-project-version"]);
        }
        return res.status(201).jsonp(resp.data);
      })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

  }
);

/**
 * Update a specific project
 * @body { "name": String }
 * @returns Empty
 */
router.put("/:user/:project", auth.checkToken, function (req, res, next) {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .put(projectsURL + `${ownerId}/${req.params.project}`, req.body, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined, 
      headers: {
        Authorization: req.headers["authorization"],
        "X-Project-Version": req.headers["x-project-version"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.sendStatus(204);
    })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

});

/**
 * Update a tool from a project
 * @body { "params" : Object }
 * @returns Empty
 */
router.put(
  "/:user/:project/tool/:tool",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    axios
      .put(
        projectsURL +
          `${ownerId}/${req.params.project}/tool/${req.params.tool}`,
        req.body,
        { httpsAgent: httpsAgent,
          params: req.query.share ? { share: req.query.share } : undefined,
          headers: {
            Authorization: req.headers["authorization"],
            "X-Project-Version": req.headers["x-project-version"],
            "X-Caller-Id": callerId,
          },
         }
      )

      .then((resp) => {
        if (resp.headers?.["x-project-version"]) {
          res.set("X-Project-Version", resp.headers["x-project-version"]);
        }
        return res.sendStatus(204);
      })
      .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))
  }
);

/**
 * Delete a user's project
 * @body Empty
 * @returns Empty
 */
/**
 * Delete a user's project
 * @body Empty
 * @returns Empty
 */
router.delete("/:user/:project", auth.checkToken, function (req, res, next) {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .delete(projectsURL + `${ownerId}/${req.params.project}`, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Project-Version": req.headers["x-project-version"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.sendStatus(204);
    })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

});

/**
 * Remove an image from a user's project
 * @body Empty
 * @returns Empty
 */
router.delete(
  "/:user/:project/img/:img",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    axios
      .delete(
        projectsURL +
          `${ownerId}/${req.params.project}/img/${req.params.img}`,
        { httpsAgent: httpsAgent,
          params: req.query.share ? { share: req.query.share } : undefined,
          headers: {
            Authorization: req.headers["authorization"],
            "X-Project-Version": req.headers["x-project-version"],
            "X-Caller-Id": callerId,
          },
         }
      )

      .then((resp) => {
        if (resp.headers?.["x-project-version"]) {
          res.set("X-Project-Version", resp.headers["x-project-version"]);
        }
        return res.sendStatus(204);
      })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

  }
);

/**
 * Remove a tool from a user's project
 * @body Empty
 * @returns Empty
 */
router.delete(
  "/:user/:project/tool/:tool",
  auth.checkToken,
  function (req, res, next) {
    const ownerId = req.query.owner || req.params.user;
    const callerId = req.authUserId || req.params.user;

    axios
      .delete(
        projectsURL +
          `${ownerId}/${req.params.project}/tool/${req.params.tool}`,
        { httpsAgent: httpsAgent,
          params: req.query.share ? { share: req.query.share } : undefined,
          headers: {
            Authorization: req.headers["authorization"],
            "X-Project-Version": req.headers["x-project-version"],
            "X-Caller-Id": callerId,
          },
         }
      )

      .then((resp) => {
        if (resp.headers?.["x-project-version"]) {
          res.set("X-Project-Version", resp.headers["x-project-version"]);
        }
        return res.sendStatus(204);
      })
    .catch((err) => forwardAxiosError(res, err, "mensagem fallback"))

  }
);

// limpar tools + resultados + previews
router.post("/:user/:project/clear", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .post(
      projectsURL + `${ownerId}/${req.params.project}/clear`,
      {},
      {
        httpsAgent,
        params: req.query.share ? { share: req.query.share } : undefined,
        headers: {
          Authorization: req.headers["authorization"],
          "X-Project-Version": req.headers["x-project-version"],
          "X-Caller-Id": callerId,
        },
      },
    )
    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.sendStatus(204);
    })
    .catch((err) => forwardAxiosError(res, err, "Error clearing project"));
});

// ================== AI ASSISTANT ==================

// sugestões do assistente de IA para um projeto
router.post("/:user/:project/assistant/suggest", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .post(
      projectsURL + `${ownerId}/${req.params.project}/assistant/suggest`,
      req.body,
      {
        httpsAgent,
        params: req.query.share ? { share: req.query.share } : undefined,
        headers: {
          Authorization: req.headers["authorization"],
          "X-Project-Version": req.headers["x-project-version"],
          "X-Caller-Id": callerId,
        },
      },
    )
    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.status(200).jsonp(resp.data);
    })
    .catch((err) => forwardAxiosError(res, err, "Error generating assistant suggestions"));
});

// ================== FIM AI ASSISTANT ==================

// ================== PRESENCE (ACTIVE EDITORS) ==================

// heartbeat: manter editor ativo
router.post("/:user/:project/presence", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .post(
      projectsURL + `${ownerId}/${req.params.project}/presence`,
      {},
      {
        httpsAgent,
        params: req.query.share ? { share: req.query.share } : undefined,
        headers: {
          Authorization: req.headers["authorization"],
          "X-Caller-Id": callerId,
        },
      },
    )
    .then((resp) => res.status(204).send())
    .catch((err) => forwardAxiosError(res, err, "Error updating presence"));
});

// libertar slot
router.delete("/:user/:project/presence", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .delete(projectsURL + `${ownerId}/${req.params.project}/presence`, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Caller-Id": callerId,
      },
    })
    .then(() => res.sendStatus(204))
    .catch((err) => forwardAxiosError(res, err, "Error releasing presence"));
});

router.post("/:user/:project/dirty", auth.checkToken, (req, res) => {
  const ownerId = req.query.owner || req.params.user;
  const callerId = req.authUserId || req.params.user;

  axios
    .post(projectsURL + `${ownerId}/${req.params.project}/dirty`, req.body, {
      httpsAgent,
      params: req.query.share ? { share: req.query.share } : undefined,
      headers: {
        Authorization: req.headers["authorization"],
        "X-Project-Version": req.headers["x-project-version"],
        "X-Caller-Id": callerId,
      },
    })
    .then((resp) => {
      if (resp.headers?.["x-project-version"]) {
        res.set("X-Project-Version", resp.headers["x-project-version"]);
      }
      return res.sendStatus(204);
    })
    .catch((err) => forwardAxiosError(res, err, "Error setting dirty flag"));
});


// ================== END PRESENCE ==================

module.exports = router;