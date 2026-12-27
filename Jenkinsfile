pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
    }

    parameters {
        booleanParam(
            name: 'PUSH_IMAGE',
            defaultValue: false,
            description: 'Push the built image to Docker Hub'
        )
        string(
            name: 'IMAGE_NAME',
            defaultValue: 'desk-dine',
            description: 'Docker image name; use your Docker Hub username, for example myuser/desk-dine, when pushing'
        )
    }

    environment {
        DOCKERHUB_CREDENTIALS_ID = 'dockerhub-credentials'
    }

    stages {
        stage('Checkout') {
            steps {
                git branch: 'main', url: 'https://github.com/ashokr123/Desk_Dine.git'
            }
        }

        stage('Install dependencies') {
            steps {
                sh 'npm ci --no-audit --no-fund'
            }
        }

        stage('SonarQube analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'
                    withSonarQubeEnv('SonarQube') {
                        sh "${scannerHome}/bin/sonar-scanner -Dsonar.projectKey=desk-dine -Dsonar.projectName='Desk Dine' -Dsonar.sources=server.js,public -Dsonar.exclusions='**/node_modules/**,**/coverage/**'"
                    }
                }
            }
        }

        stage('Build Docker image') {
            steps {
                sh 'docker build --pull --tag "$IMAGE_NAME:$BUILD_NUMBER" .'
            }
        }

        stage('Push Docker image') {
            when {
                expression {
                    params.PUSH_IMAGE
                }
            }
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: env.DOCKERHUB_CREDENTIALS_ID,
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {
                    sh '''
                        set +x
                        printf '%s' "$DOCKER_PASSWORD" | docker login --username "$DOCKER_USER" --password-stdin
                        docker tag "$IMAGE_NAME:$BUILD_NUMBER" "docker.io/$IMAGE_NAME:$BUILD_NUMBER"
                        docker tag "$IMAGE_NAME:$BUILD_NUMBER" "docker.io/$IMAGE_NAME:latest"
                        docker push "docker.io/$IMAGE_NAME:$BUILD_NUMBER"
                        docker push "docker.io/$IMAGE_NAME:latest"
                        docker logout
                    '''
                }
            }
        }
    }
}

